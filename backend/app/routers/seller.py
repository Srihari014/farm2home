from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from typing import List, Optional
from datetime import datetime, date, timedelta

from app.database.connection import get_db
from app.database.models import (
    SellerProfile, DeliverySlot, Order, OrderItem,
    Product, Review, InventoryTransaction, Delivery, Payment, Notification
)
from app.schemas.product import DeliverySlotCreate, DeliverySlotResponse
from app.schemas.order import OrderStatusUpdate
from app.core.dependencies import get_current_approved_seller, require_seller, get_current_user
from app.ai.price_prediction import analyze_market_price

router = APIRouter(prefix="/seller", tags=["Farmer / Seller Operations"])

@router.get("/profile")
def get_seller_profile(
    user = Depends(require_seller),
    db: Session = Depends(get_db)
):
    profile = db.query(SellerProfile).filter(SellerProfile.user_id == user.id).first()
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Seller profile not found")
    return profile

@router.put("/profile")
def update_seller_profile(
    data: dict,
    user = Depends(require_seller),
    db: Session = Depends(get_db)
):
    profile = db.query(SellerProfile).filter(SellerProfile.user_id == user.id).first()
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Seller profile not found")

    allowed_fields = [
        "farm_name", "farm_address", "village_town", "district",
        "state", "pin_code", "latitude", "longitude", "main_crops",
        "bank_account_no", "ifsc_code", "delivery_radius_km", "daily_order_capacity"
    ]
    for field in allowed_fields:
        if field in data:
            setattr(profile, field, data[field])

    db.commit()
    db.refresh(profile)
    return {"message": "Profile updated successfully", "profile": profile}

# ----------------- Delivery Slots -----------------
@router.get("/slots")
def list_delivery_slots(
    seller: SellerProfile = Depends(get_current_approved_seller),
    db: Session = Depends(get_db)
):
    return db.query(DeliverySlot).filter(DeliverySlot.seller_id == seller.id).all()

@router.post("/slots", response_model=DeliverySlotResponse)
def add_delivery_slot(
    data: DeliverySlotCreate,
    seller: SellerProfile = Depends(get_current_approved_seller),
    db: Session = Depends(get_db)
):
    slot = DeliverySlot(seller_id=seller.id, **data.model_dump())
    db.add(slot)
    db.commit()
    db.refresh(slot)
    return slot

@router.delete("/slots/{id}")
def delete_delivery_slot(
    id: int,
    seller: SellerProfile = Depends(get_current_approved_seller),
    db: Session = Depends(get_db)
):
    slot = db.query(DeliverySlot).filter(DeliverySlot.id == id, DeliverySlot.seller_id == seller.id).first()
    if not slot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Slot not found")
    db.delete(slot)
    db.commit()
    return {"message": "Delivery slot deleted"}

# ----------------- Order Management -----------------
@router.get("/orders")
def get_seller_orders(
    status_filter: Optional[str] = Query(None),
    seller: SellerProfile = Depends(get_current_approved_seller),
    db: Session = Depends(get_db)
):
    query = db.query(Order).filter(Order.seller_id == seller.id)
    if status_filter and status_filter != "ALL":
        query = query.filter(Order.status == status_filter)

    orders = query.order_by(desc(Order.created_at)).all()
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
            "consumer_name": o.consumer.full_name if o.consumer else "",
            "consumer_phone": o.consumer.phone if o.consumer else "",
            "delivery_address": f"{o.address.house_building}, {o.address.street}, {o.address.area or ''}, {o.address.city} - {o.address.pin_code}" if o.address else "",
            "scheduled_delivery_date": o.scheduled_delivery_date,
            "scheduled_delivery_time_slot": o.scheduled_delivery_time_slot,
            "status": o.status,
            "subtotal": o.subtotal,
            "delivery_fee": o.delivery_fee,
            "total_amount": o.total_amount,
            "items": items,
            "payment_status": o.payment.status if o.payment else "PENDING",
            "created_at": o.created_at
        })
    return results

@router.put("/orders/{id}/status")
def update_order_status(
    id: int,
    data: OrderStatusUpdate,
    seller: SellerProfile = Depends(get_current_approved_seller),
    db: Session = Depends(get_db)
):
    order = db.query(Order).filter(Order.id == id, Order.seller_id == seller.id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    valid_statuses = [
        "ACCEPTED_BY_SELLER", "REJECTED_BY_SELLER", "PREPARING",
        "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "DELIVERED"
    ]
    if data.status not in valid_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status '{data.status}'. Valid transitions: {valid_statuses}"
        )

    # If rejected by seller, restore reserved inventory
    if data.status == "REJECTED_BY_SELLER":
        order.rejected_reason = data.note or "Rejected by seller due to crop availability"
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
                    note=f"Stock restored: Order #{order.order_number} rejected by seller"
                )
                db.add(inv)

        if order.payment and order.payment.status == "SUCCESSFUL":
            order.payment.status = "REFUND_PENDING"

    # If delivered, update delivery record
    if data.status == "DELIVERED":
        if order.delivery:
            order.delivery.status = "DELIVERED"
            order.delivery.actual_delivery_time = datetime.now().strftime("%I:%M %p")

    order.status = data.status
    db.add(Notification(
        user_id=order.consumer_id,
        title="Your farm order was updated",
        message=f"Order #{order.order_number} is now {data.status.replace('_', ' ').lower()}.",
        notification_type="ORDER",
        link_url=f"/consumer/orders/{order.id}"
    ))
    db.commit()
    return {"message": f"Order status updated to {data.status}", "order_id": order.id, "new_status": order.status}

# ----------------- Farmer Wallet -----------------
@router.get("/wallet")
def get_seller_wallet(
    seller: SellerProfile = Depends(get_current_approved_seller),
    db: Session = Depends(get_db)
):
    orders = db.query(Order).filter(Order.seller_id == seller.id).order_by(desc(Order.created_at)).all()
    terminal = {"DELIVERED", "CANCELLED", "REJECTED_BY_SELLER", "REFUNDED"}
    earned = sum(float(order.subtotal or 0) for order in orders if order.status == "DELIVERED")
    pending = sum(float(order.subtotal or 0) for order in orders if order.status not in terminal)
    transactions = [{
        "order_id": order.id,
        "order_number": order.order_number,
        "amount": round(float(order.subtotal or 0), 2),
        "status": order.status,
        "payment_status": order.payment.status if order.payment else "PENDING",
        "date": order.created_at.strftime("%Y-%m-%d") if order.created_at else "",
    } for order in orders[:20]]
    return {
        "earned_total": round(earned, 2),
        "pending_total": round(pending, 2),
        "transactions": transactions,
        "note": "Order-value ledger only; bank payout release is not configured."
    }

# ----------------- Farmer Dashboard Analytics -----------------
@router.get("/dashboard-stats")
def get_seller_dashboard_metrics(
    seller: SellerProfile = Depends(get_current_approved_seller),
    db: Session = Depends(get_db)
):
    # Total products
    total_products = db.query(func.count(Product.id)).filter(Product.seller_id == seller.id).scalar() or 0
    total_stock_kg = db.query(func.sum(Product.stock_quantity)).filter(Product.seller_id == seller.id).scalar() or 0.0

    # Orders count
    total_orders = db.query(func.count(Order.id)).filter(Order.seller_id == seller.id).scalar() or 0
    pending_orders = db.query(func.count(Order.id)).filter(
        Order.seller_id == seller.id,
        Order.status.in_(["ORDER_PLACED", "CONFIRMED", "ACCEPTED_BY_SELLER", "PREPARING"])
    ).scalar() or 0
    completed_orders = db.query(func.count(Order.id)).filter(
        Order.seller_id == seller.id,
        Order.status == "DELIVERED"
    ).scalar() or 0

    # Earnings
    total_sales = db.query(func.sum(Order.subtotal)).filter(
        Order.seller_id == seller.id,
        Order.status == "DELIVERED"
    ).scalar() or 0.0

    # Seller average rating
    avg_rating = db.query(func.avg(Review.overall_rating)).filter(
        Review.seller_id == seller.id,
        Review.is_hidden_by_admin == False
    ).scalar() or 5.0
    total_reviews = db.query(func.count(Review.id)).filter(
        Review.seller_id == seller.id,
        Review.is_hidden_by_admin == False
    ).scalar() or 0

    # Low stock alerts (stock < 15)
    low_stock_products = db.query(Product).filter(
        Product.seller_id == seller.id,
        Product.stock_quantity <= 15.0
    ).all()
    low_stock_list = [{
        "id": p.id,
        "name": p.name,
        "stock_quantity": p.stock_quantity,
        "unit": p.unit
    } for p in low_stock_products]

    # Best selling products
    best_sellers = db.query(
        OrderItem.product_name,
        func.sum(OrderItem.quantity).label("total_sold"),
        func.sum(OrderItem.total_price).label("total_revenue")
    ).join(Order).filter(
        Order.seller_id == seller.id,
        Order.status == "DELIVERED"
    ).group_by(OrderItem.product_name).order_by(desc("total_sold")).limit(5).all()

    best_sellers_list = [{
        "name": b[0],
        "quantity_sold": float(b[1]),
        "revenue": float(b[2])
    } for b in best_sellers]

    return {
        "farm_name": seller.farm_name,
        "total_products": total_products,
        "total_stock": round(float(total_stock_kg), 1),
        "total_orders": total_orders,
        "pending_orders": pending_orders,
        "completed_orders": completed_orders,
        "total_earnings_inr": round(float(total_sales), 2),
        "average_rating": round(float(avg_rating), 1),
        "total_reviews": total_reviews,
        "low_stock_alerts": low_stock_list,
        "best_selling_products": best_sellers_list
    }


@router.get("/market-insights")
def get_seller_market_insights(
    seller: SellerProfile = Depends(get_current_approved_seller),
    db: Session = Depends(get_db)
):
    products = db.query(Product).filter(Product.seller_id == seller.id).order_by(desc(Product.created_at)).all()
    orders = db.query(Order).filter(Order.seller_id == seller.id).order_by(desc(Order.created_at)).all()
    delivered_orders = [order for order in orders if order.status == "DELIVERED"]
    recent_cutoff = datetime.now() - timedelta(days=30)

    sales_by_product = {}
    monthly = {}
    current = datetime.now()
    for month_offset in range(5, -1, -1):
        absolute_month = current.year * 12 + current.month - 1 - month_offset
        year, month = divmod(absolute_month, 12)
        month += 1
        month_key = f"{year:04d}-{month:02d}"
        monthly[month_key] = {
            "month": datetime(year, month, 1).strftime("%b %Y"),
            "delivered_revenue_inr": 0.0,
            "delivered_orders": 0,
        }

    for order in delivered_orders:
        if order.created_at:
            month_key = order.created_at.strftime("%Y-%m")
            if month_key in monthly:
                monthly[month_key]["delivered_revenue_inr"] += float(order.subtotal or 0)
                monthly[month_key]["delivered_orders"] += 1
        for item in order.items:
            totals = sales_by_product.setdefault(item.product_id, {
                "quantity": 0.0,
                "revenue": 0.0,
                "quantity_30d": 0.0,
            })
            totals["quantity"] += float(item.quantity or 0)
            totals["revenue"] += float(item.total_price or 0)
            if order.created_at and order.created_at >= recent_cutoff:
                totals["quantity_30d"] += float(item.quantity or 0)

    product_rows = []
    state = seller.state or "Telangana"
    district = seller.district or "Rangareddy"
    for product in products:
        sales = sales_by_product.get(product.id, {})
        benchmark = analyze_market_price(product.name, state=state, district=district)
        low = float(benchmark["suggested_min_price"])
        high = float(benchmark["suggested_max_price"])
        current_price = float(product.price_per_unit or 0)
        price_position = "BELOW_RANGE" if current_price < low else "ABOVE_RANGE" if current_price > high else "IN_RANGE"
        product_rows.append({
            "id": product.id,
            "name": product.name,
            "category_name": product.category.name if product.category else "",
            "unit": product.unit,
            "current_price": current_price,
            "market_reference_price": float(benchmark["market_reference_price"]),
            "suggested_min_price": low,
            "suggested_max_price": high,
            "trend_direction": benchmark["trend_direction"],
            "price_position": price_position,
            "stock_quantity": float(product.stock_quantity or 0),
            "is_available": bool(product.is_available),
            "is_approved": bool(product.is_approved),
            "quantity_sold": round(sales.get("quantity", 0.0), 2),
            "quantity_sold_30d": round(sales.get("quantity_30d", 0.0), 2),
            "revenue_inr": round(sales.get("revenue", 0.0), 2),
        })

    product_rows.sort(key=lambda item: (item["revenue_inr"], item["quantity_sold"]), reverse=True)
    for item in monthly.values():
        item["delivered_revenue_inr"] = round(item["delivered_revenue_inr"], 2)

    active_statuses = {"ORDER_PLACED", "CONFIRMED", "ACCEPTED_BY_SELLER", "PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"}
    total_delivered_revenue = sum(float(order.subtotal or 0) for order in delivered_orders)
    return {
        "farm_name": seller.farm_name,
        "district": district,
        "state": state,
        "summary": {
            "total_listings": len(products),
            "active_listings": sum(1 for product in products if product.is_available and product.is_approved and product.stock_quantity > 0),
            "delivered_orders": len(delivered_orders),
            "active_orders": sum(1 for order in orders if order.status in active_statuses),
            "delivered_revenue_inr": round(total_delivered_revenue, 2),
            "products_with_price_outside_range": sum(1 for item in product_rows if item["price_position"] != "IN_RANGE"),
        },
        "monthly_trend": list(monthly.values()),
        "products": product_rows,
    }
