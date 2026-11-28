import uuid
from datetime import datetime, date
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import case, desc, text

from app.database.connection import get_db
from app.database.models import (
    Order, OrderItem, Product, SellerProfile, ConsumerAddress,
    Payment, Delivery, Refund, InventoryTransaction, User, DeliverySlot, Notification
)
from app.schemas.order import OrderCreateRequest, OrderResponse
from app.core.delivery_assignment import assign_delivery_partner
from app.core.pricing import FREE_DELIVERY_THRESHOLD, ORDER_DISCOUNT_THRESHOLD, ORDER_DISCOUNT_RATE
from app.core.dependencies import require_consumer, get_current_user
from app.routers.locations import calculate_haversine_distance, calculate_delivery_charge

router = APIRouter(prefix="/orders", tags=["Orders & Checkout Management"])

@router.post("/", status_code=status.HTTP_201_CREATED)
def place_order(
    data: OrderCreateRequest,
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db)
):
    # SQLite ignores SELECT FOR UPDATE. Acquire its write lock before reading stock so
    # concurrent checkouts serialize instead of both reserving the same final units.
    if db.get_bind().dialect.name == "sqlite":
        db.execute(text("BEGIN IMMEDIATE"))

    # 1. Validate Address
    address = db.query(ConsumerAddress).filter(
        ConsumerAddress.id == data.address_id,
        ConsumerAddress.user_id == current_user.id
    ).first()
    if not address:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Delivery address not found")

    # 2. Validate Seller
    seller = db.query(SellerProfile).filter(
        SellerProfile.id == data.seller_id,
        SellerProfile.status == "APPROVED"
    ).first()
    if not seller:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Seller not found or not currently active")

    # 3. Check Delivery Distance & Radius
    distance_km = calculate_haversine_distance(address.latitude, address.longitude, seller.latitude, seller.longitude)
    if distance_km > seller.delivery_radius_km:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Delivery address is {distance_km} km away, which exceeds the farmer's maximum delivery radius of {seller.delivery_radius_km} km."
        )

    # 4. Check Items and Atomic Stock Deduction with Pessimistic Locking
    if not data.items:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cart is empty")

    subtotal = 0.0
    items_to_create = []

    try:
        for item_data in data.items:
            # Keep the row lock for databases that support it. The conditional UPDATE
            # below is the final guard against a stale stock read on every database.
            product = db.query(Product).filter(
                Product.id == item_data.product_id,
                Product.seller_id == seller.id
            ).with_for_update().first()

            if not product:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Product ID {item_data.product_id} not found under this farmer"
                )

            requested_quantity = item_data.quantity
            available_quantity = max(0.0, float(product.stock_quantity or 0))
            if not product.is_available or available_quantity < requested_quantity:
                if available_quantity <= 0:
                    detail = f"Out of stock: '{product.name}'. Remaining stock: 0 {product.unit}."
                elif not product.is_available:
                    detail = f"'{product.name}' is currently unavailable. Remaining stock: {available_quantity:g} {product.unit}."
                else:
                    detail = f"Only {available_quantity:g} {product.unit} of '{product.name}' remain in stock; requested {requested_quantity:g}."
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)

            item_total = round(product.price_per_unit * requested_quantity, 2)
            subtotal += item_total

            # Reserve stock only if the database still has enough available.
            rows_updated = db.query(Product).filter(
                Product.id == item_data.product_id,
                Product.seller_id == seller.id,
                Product.is_available == True,
                Product.stock_quantity >= requested_quantity
            ).update(
                {
                    Product.stock_quantity: Product.stock_quantity - requested_quantity,
                    Product.is_available: case(
                        (Product.stock_quantity - requested_quantity > 0, True),
                        else_=False
                    )
                },
                synchronize_session=False
            )
            if not rows_updated:
                db.refresh(product)
                available_quantity = max(0.0, float(product.stock_quantity or 0))
                detail = (
                    f"Out of stock: '{product.name}'. Remaining stock: 0 {product.unit}."
                    if available_quantity <= 0
                    else f"Only {available_quantity:g} {product.unit} of '{product.name}' remain in stock; requested {requested_quantity:g}."
                )
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)

            db.refresh(product)

            items_to_create.append({
                "product": product,
                "quantity": item_data.quantity,
                "unit_price": product.price_per_unit,
                "total_price": item_total
            })

        subtotal = round(subtotal, 2)
        delivery_fee = 0.0 if subtotal >= FREE_DELIVERY_THRESHOLD else calculate_delivery_charge(distance_km)
        discount_amount = round(subtotal * ORDER_DISCOUNT_RATE, 2) if subtotal >= ORDER_DISCOUNT_THRESHOLD else 0.0
        platform_fee = 10.0  # Transparent fixed platform convenience charge
        total_amount = round(subtotal - discount_amount + delivery_fee + platform_fee, 2)

        order_number = f"F2H-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

        # 5. Create Order
        order = Order(
            order_number=order_number,
            consumer_id=current_user.id,
            seller_id=seller.id,
            address_id=address.id,
            delivery_slot_id=data.delivery_slot_id,
            scheduled_delivery_date=data.scheduled_delivery_date,
            scheduled_delivery_time_slot=data.scheduled_delivery_time_slot,
            status="ORDER_PLACED",
            subtotal=subtotal,
            delivery_fee=delivery_fee,
            platform_fee=platform_fee,
            total_amount=total_amount
        )
        db.add(order)
        db.flush()
        db.add(Notification(
            user_id=seller.user_id,
            title="New farm order",
            message=f"Order #{order.order_number} is waiting for your confirmation.",
            notification_type="ORDER",
            link_url="/seller/orders"
        ))
        db.add(Notification(
            user_id=current_user.id,
            title="Your order is on its way to the farm",
            message=f"Order #{order.order_number} has been placed. Follow its harvest and delivery progress.",
            notification_type="ORDER",
            link_url=f"/consumer/orders/{order.id}"
        ))

        # 6. Create OrderItems & Inventory Transactions
        for entry in items_to_create:
            prod = entry["product"]
            order_item = OrderItem(
                order_id=order.id,
                product_id=prod.id,
                product_name=prod.name,
                unit=prod.unit,
                unit_price=entry["unit_price"],
                quantity=entry["quantity"],
                total_price=entry["total_price"]
            )
            db.add(order_item)

            inv = InventoryTransaction(
                product_id=prod.id,
                transaction_type="ORDER_RESERVED",
                quantity=-entry["quantity"],
                balance_after=prod.stock_quantity,
                reference_order_id=order.id,
                note=f"Stock reserved for Order #{order.order_number}"
            )
            db.add(inv)
            if prod.stock_quantity <= 15:
                low_stock_notice = db.query(Notification).filter(
                    Notification.user_id == seller.user_id,
                    Notification.title == "Stock running low",
                    Notification.is_read == False,
                    Notification.message.like(f"{prod.name}%")
                ).first()
                if not low_stock_notice:
                    db.add(Notification(
                        user_id=seller.user_id,
                        title="Stock running low",
                        message=f"{prod.name} has {prod.stock_quantity:g} {prod.unit} left after an order reservation.",
                        notification_type="STOCK",
                        link_url="/seller/products"
                    ))

        # 7. Create Delivery Tracking
        tracking_num = f"TRK-{order_number}"
        delivery = Delivery(
            order_id=order.id,
            tracking_number=tracking_num,
            status="PENDING",
            distance_km=distance_km,
            estimated_delivery_time=f"{data.scheduled_delivery_date} ({data.scheduled_delivery_time_slot})"
        )
        db.add(delivery)
        assign_delivery_partner(db, delivery)

        # 8. Create Payment Record
        txn_id = f"TXN-{uuid.uuid4().hex[:12].upper()}"
        payment = Payment(
            order_id=order.id,
            payment_method=data.payment_method,
            transaction_id=txn_id,
            amount=total_amount,
            currency="INR",
            status="PENDING"
        )
        db.add(payment)

        db.commit()
        db.refresh(order)

        return {
            "message": "Order placed successfully",
            "order_id": order.id,
            "order_number": order.order_number,
            "total_amount": order.total_amount,
            "payment_id": payment.id,
            "transaction_id": txn_id
        }
    except Exception as e:
        db.rollback()
        raise e

@router.get("/")
def get_consumer_orders(
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db)
):
    orders = db.query(Order).filter(
        Order.consumer_id == current_user.id
    ).order_by(desc(Order.created_at)).all()

    results = []
    for o in orders:
        items = [{
            "id": it.id,
            "product_id": it.product_id,
            "product_name": it.product_name,
            "unit": it.unit,
            "unit_price": it.unit_price,
            "quantity": it.quantity,
            "total_price": it.total_price
        } for it in o.items]

        results.append({
            "id": o.id,
            "order_number": o.order_number,
            "farmer_name": o.seller.farm_name if o.seller else "",
            "seller_id": o.seller_id,
            "scheduled_delivery_date": o.scheduled_delivery_date,
            "scheduled_delivery_time_slot": o.scheduled_delivery_time_slot,
            "status": o.status,
            "subtotal": o.subtotal,
            "delivery_fee": o.delivery_fee,
            "platform_fee": o.platform_fee,
            "total_amount": o.total_amount,
            "discount_amount": round(max(0.0, o.subtotal + o.delivery_fee + o.platform_fee - o.total_amount), 2),
            "items": items,
            "estimated_delivery_time": o.delivery.estimated_delivery_time if o.delivery else f"{o.scheduled_delivery_date} ({o.scheduled_delivery_time_slot})",
            "payment_status": o.payment.status if o.payment else "PENDING",
            "payment_method": o.payment.payment_method if o.payment else "",
            "delivery_status": o.delivery.status if o.delivery else "PENDING",
            "delivery_partner": {
                "id": o.delivery.partner.id,
                "name": o.delivery.partner.name,
                "phone": o.delivery.partner.phone,
                "profile_image_url": o.delivery.partner.profile_image_url,
            } if o.delivery and o.delivery.partner else None,
            "has_reviewed": o.review is not None,
            "created_at": o.created_at
        })
    return results

@router.get("/{id}")
def get_order_details(
    id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    order = db.query(Order).filter(Order.id == id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    # Authorization: only consumer, seller of this order, or admin
    is_owner = (current_user.role == "CONSUMER" and order.consumer_id == current_user.id)
    is_seller = (current_user.role == "SELLER" and order.seller_id == current_user.seller_profile.id)
    is_admin = (current_user.role == "ADMIN")

    if not (is_owner or is_seller or is_admin):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this order")

    items = [{
        "id": it.id,
        "product_id": it.product_id,
        "product_name": it.product_name,
        "unit": it.unit,
        "unit_price": it.unit_price,
        "quantity": it.quantity,
        "total_price": it.total_price
    } for it in order.items]

    return {
        "id": order.id,
        "order_number": order.order_number,
        "status": order.status,
        "scheduled_delivery_date": order.scheduled_delivery_date,
        "scheduled_delivery_time_slot": order.scheduled_delivery_time_slot,
        "subtotal": order.subtotal,
        "delivery_fee": order.delivery_fee,
        "platform_fee": order.platform_fee,
        "total_amount": order.total_amount,
        "discount_amount": round(max(0.0, order.subtotal + order.delivery_fee + order.platform_fee - order.total_amount), 2),
        "cancellation_reason": order.cancellation_reason,
        "rejected_reason": order.rejected_reason,
        "items": items,
        "consumer": {
            "name": order.consumer.full_name if order.consumer else "",
            "phone": order.consumer.phone if order.consumer else ""
        },
        "seller": {
            "id": order.seller.id,
            "farm_name": order.seller.farm_name,
            "farm_address": order.seller.farm_address,
            "district": order.seller.district,
            "state": order.seller.state,
            "phone": order.seller.user.phone if order.seller.user else ""
        },
        "delivery_address": {
            "recipient_name": order.address.recipient_name,
            "phone": order.address.phone,
            "address_line": f"{order.address.house_building}, {order.address.street}, {order.address.area or ''}, {order.address.city} - {order.address.pin_code}",
            "landmark": order.address.landmark
        } if order.address else None,
        "payment": {
            "method": order.payment.payment_method if order.payment else "",
            "transaction_id": order.payment.transaction_id if order.payment else "",
            "status": order.payment.status if order.payment else "PENDING",
            "amount": order.payment.amount if order.payment else 0.0,
            "failure_reason": order.payment.failure_reason if order.payment else None
        } if order.payment else None,
        "refund": {
            "status": order.refund.status,
            "amount": order.refund.amount,
            "reason": order.refund.reason,
        } if order.refund else None,
        "delivery": {
            "tracking_number": order.delivery.tracking_number if order.delivery else "",
            "status": order.delivery.status if order.delivery else "PENDING",
            "distance_km": order.delivery.distance_km if order.delivery else 0.0,
            "estimated_delivery_time": order.delivery.estimated_delivery_time if order.delivery else "",
            "partner": {
                "id": order.delivery.partner.id,
                "name": order.delivery.partner.name,
                "phone": order.delivery.partner.phone,
                "profile_image_url": order.delivery.partner.profile_image_url,
            } if order.delivery and order.delivery.partner else None
        } if order.delivery else None,
        "has_reviewed": order.review is not None,
        "created_at": order.created_at
    }

@router.post("/{id}/cancel")
def cancel_order(
    id: int,
    reason: dict,
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db)
):
    order = db.query(Order).filter(Order.id == id, Order.consumer_id == current_user.id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    non_cancellable = ["OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUNDED"]
    shipped_delivery_states = ["PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED"]
    if order.status in non_cancellable or (order.delivery and order.delivery.status in shipped_delivery_states):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Order cannot be cancelled at this stage (current status: {order.status})"
        )

    # Restore reserved stock
    for item in order.items:
        prod = db.query(Product).filter(Product.id == item.product_id).with_for_update().first()
        if prod:
            prod.stock_quantity += item.quantity
            prod.is_available = True
            inv = InventoryTransaction(
                product_id=prod.id,
                transaction_type="ORDER_CANCELLED_RESTORE",
                quantity=item.quantity,
                balance_after=prod.stock_quantity,
                reference_order_id=order.id,
                note=f"Stock restored: Order #{order.order_number} cancelled by customer"
            )
            db.add(inv)

    order.status = "CANCELLED"
    order.cancellation_reason = reason.get("reason", "Cancelled by customer")

    # Cash-on-delivery orders cancelled before dispatch have no collected payment to refund.
    if order.payment:
        if order.payment.payment_method in ["CASH_ON_DELIVERY", "PAY_ON_DELIVERY"]:
            order.payment.status = "CANCELLED"
            order.payment.failure_reason = "Cancelled before shipment; cash was not collected, so no refund is due."
        elif order.payment.status == "SUCCESSFUL":
            order.payment.status = "REFUND_PENDING"
            if not order.refund:
                db.add(Refund(
                    payment_id=order.payment.id,
                    order_id=order.id,
                    amount=order.payment.amount,
                    reason=order.cancellation_reason,
                    status="INITIATED",
                ))
        else:
            order.payment.status = "CANCELLED"

    db.commit()
    return {"message": "Order cancelled successfully and reserved stock restored"}
