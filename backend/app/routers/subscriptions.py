from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database.connection import get_db
from app.database.models import BasketSubscription, ConsumerAddress, Notification, Product, SellerProfile, User

router = APIRouter(prefix="/subscriptions", tags=["Recurring Vegetable Baskets"])


def _consumer(user: User):
    if user.role != "CONSUMER":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Consumer account required")
    return user


def _serialize(subscription: BasketSubscription, db: Session):
    items = []
    for entry in subscription.items or []:
        product = db.query(Product).filter(Product.id == entry["product_id"]).first()
        if not product:
            continue
        image = next((image.image_url for image in product.images if image.is_primary), None)
        items.append({
            "product_id": product.id,
            "product_name": product.name,
            "quantity": entry["quantity"],
            "unit": product.unit,
            "price_per_unit": product.price_per_unit,
            "seller_id": product.seller_id,
            "primary_image": image,
        })
    farm = db.query(SellerProfile).filter(SellerProfile.id == subscription.seller_id).first()
    return {
        "id": subscription.id,
        "cadence": subscription.cadence,
        "status": subscription.status,
        "next_delivery_date": str(subscription.next_delivery_date),
        "farm_name": farm.farm_name if farm else "Local farm",
        "address_id": subscription.address_id,
        "items": items,
    }


@router.get("/")
def list_subscriptions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    consumer = _consumer(user)
    rows = db.query(BasketSubscription).filter(
        BasketSubscription.consumer_id == consumer.id
    ).order_by(BasketSubscription.created_at.desc()).all()
    return [_serialize(row, db) for row in rows]


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_subscription(data: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    consumer = _consumer(user)
    cadence = str(data.get("cadence", "WEEKLY")).upper()
    if cadence not in {"DAILY", "WEEKLY"}:
        raise HTTPException(status_code=400, detail="Cadence must be DAILY or WEEKLY")

    address = db.query(ConsumerAddress).filter(
        ConsumerAddress.id == data.get("address_id"),
        ConsumerAddress.user_id == consumer.id
    ).first()
    if not address:
        raise HTTPException(status_code=404, detail="Choose one of your saved delivery addresses")

    requested_items = data.get("items") or []
    if not requested_items:
        raise HTTPException(status_code=400, detail="Choose at least one vegetable")

    stored_items = []
    seller_ids = set()
    for item in requested_items:
        try:
            product_id = int(item["product_id"])
            quantity = float(item.get("quantity", 1))
        except (KeyError, TypeError, ValueError):
            raise HTTPException(status_code=400, detail="Each basket item needs a product and quantity")
        if quantity <= 0:
            raise HTTPException(status_code=400, detail="Quantity must be positive")
        product = db.query(Product).filter(
            Product.id == product_id,
            Product.is_available == True,
            Product.stock_quantity > 0,
            Product.is_approved == True
        ).first()
        if not product or not product.category or product.category.name.lower() != "vegetables":
            raise HTTPException(status_code=400, detail="A selected vegetable is unavailable")
        seller_ids.add(product.seller_id)
        stored_items.append({"product_id": product.id, "quantity": quantity})

    if len(seller_ids) != 1:
        raise HTTPException(status_code=400, detail="One recurring basket must come from a single farm")
    seller_id = next(iter(seller_ids))
    next_date = date.today() + timedelta(days=1 if cadence == "DAILY" else 7)
    subscription = BasketSubscription(
        consumer_id=consumer.id,
        seller_id=seller_id,
        address_id=address.id,
        cadence=cadence,
        items=stored_items,
        status="ACTIVE",
        next_delivery_date=next_date
    )
    db.add(subscription)
    db.flush()
    db.add(Notification(
        user_id=consumer.id,
        title="Recurring basket saved",
        message=f"Your {cadence.lower()} vegetable basket is saved. Load it from your dashboard when it is due.",
        notification_type="SYSTEM",
        link_url="/consumer/dashboard"
    ))
    db.commit()
    db.refresh(subscription)
    return _serialize(subscription, db)


@router.put("/{subscription_id}")
def update_subscription(subscription_id: int, data: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    consumer = _consumer(user)
    subscription = db.query(BasketSubscription).filter(
        BasketSubscription.id == subscription_id,
        BasketSubscription.consumer_id == consumer.id
    ).first()
    if not subscription:
        raise HTTPException(status_code=404, detail="Subscription not found")
    next_status = str(data.get("status", "")).upper()
    if next_status not in {"ACTIVE", "PAUSED"}:
        raise HTTPException(status_code=400, detail="Status must be ACTIVE or PAUSED")
    subscription.status = next_status
    db.commit()
    return _serialize(subscription, db)


@router.delete("/{subscription_id}")
def delete_subscription(subscription_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    consumer = _consumer(user)
    subscription = db.query(BasketSubscription).filter(
        BasketSubscription.id == subscription_id,
        BasketSubscription.consumer_id == consumer.id
    ).first()
    if not subscription:
        raise HTTPException(status_code=404, detail="Subscription not found")
    db.delete(subscription)
    db.commit()
    return {"message": "Recurring basket removed"}