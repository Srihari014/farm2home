import math
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional

from app.database.connection import get_db
from app.database.models import SellerProfile, ConsumerAddress, User, Product, Review
from app.schemas.order import ConsumerAddressCreate, ConsumerAddressResponse
from app.core.dependencies import get_current_user, require_consumer

router = APIRouter(prefix="/locations", tags=["Geospatial & Farmer Discovery"])

def calculate_haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Calculates great-circle distance between two GPS coordinates in kilometers.
    """
    R = 6371.0  # Earth's radius in km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (math.sin(dlat / 2) ** 2 +
         math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) *
         math.sin(dlon / 2) ** 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(R * c, 2)

def calculate_delivery_charge(distance_km: float) -> float:
    """
    Transparent delivery charge calculation:
    - Base fee ₹25 up to 5 km.
    - ₹4 per additional km beyond 5 km.
    """
    if distance_km <= 5.0:
        return 25.0
    return round(25.0 + (distance_km - 5.0) * 4.0, 2)

@router.get("/nearby-farmers")
def find_nearby_farmers(
    lat: float = Query(..., description="Consumer Latitude"),
    lng: float = Query(..., description="Consumer Longitude"),
    max_radius_km: float = Query(50.0, description="Max search radius in km"),
    category_id: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    sellers = db.query(SellerProfile).filter(SellerProfile.status == "APPROVED").all()
    results = []

    for s in sellers:
        distance = calculate_haversine_distance(lat, lng, s.latitude, s.longitude)
        
        # Check if consumer is within farmer's serviceable radius
        is_serviceable = distance <= s.delivery_radius_km
        if distance <= max_radius_km:
            # Check products
            prod_query = db.query(Product).filter(
                Product.seller_id == s.id,
                Product.is_available == True,
                Product.is_approved == True,
                Product.stock_quantity > 0
            )
            if category_id:
                prod_query = prod_query.filter(Product.category_id == category_id)
            products = prod_query.all()

            if not products and category_id:
                continue

            avg_rating = db.query(func.avg(Review.overall_rating)).filter(
                Review.seller_id == s.id,
                Review.is_hidden_by_admin == False
            ).scalar() or 5.0

            review_count = db.query(func.count(Review.id)).filter(
                Review.seller_id == s.id,
                Review.is_hidden_by_admin == False
            ).scalar() or 0

            delivery_fee = calculate_delivery_charge(distance)

            results.append({
                "seller_id": s.id,
                "farm_name": s.farm_name,
                "farm_address": s.farm_address,
                "village_town": s.village_town,
                "district": s.district,
                "state": s.state,
                "pin_code": s.pin_code,
                "latitude": s.latitude,
                "longitude": s.longitude,
                "main_crops": s.main_crops,
                "delivery_radius_km": s.delivery_radius_km,
                "distance_km": distance,
                "is_serviceable": is_serviceable,
                "estimated_delivery_fee": delivery_fee,
                "average_rating": round(float(avg_rating), 1),
                "review_count": review_count,
                "available_products_count": len(products),
                "sample_products": [
                    {
                        "id": p.id,
                        "name": p.name,
                        "price_per_unit": p.price_per_unit,
                        "unit": p.unit,
                        "stock_quantity": p.stock_quantity,
                        "image": p.images[0].image_url if p.images else None
                    } for p in products[:4]
                ]
            })

    # Sort primarily by whether serviceable, then by distance
    results.sort(key=lambda x: (not x["is_serviceable"], x["distance_km"]))
    return results

@router.get("/check-delivery-eligibility")
def check_delivery_eligibility(
    seller_id: int = Query(...),
    consumer_lat: float = Query(...),
    consumer_lng: float = Query(...),
    db: Session = Depends(get_db)
):
    seller = db.query(SellerProfile).filter(SellerProfile.id == seller_id).first()
    if not seller:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Seller not found")

    dist = calculate_haversine_distance(consumer_lat, consumer_lng, seller.latitude, seller.longitude)
    is_eligible = dist <= seller.delivery_radius_km
    delivery_fee = calculate_delivery_charge(dist)

    return {
        "seller_id": seller.id,
        "farm_name": seller.farm_name,
        "distance_km": dist,
        "seller_delivery_radius_km": seller.delivery_radius_km,
        "is_eligible": is_eligible,
        "delivery_fee": delivery_fee if is_eligible else None,
        "message": "Delivery available to your location" if is_eligible else f"Location exceeds farmer's delivery radius of {seller.delivery_radius_km} km."
    }

# ----------------- Consumer Address Management -----------------
@router.get("/addresses", response_model=List[ConsumerAddressResponse])
def get_user_addresses(
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db)
):
    return db.query(ConsumerAddress).filter(ConsumerAddress.user_id == current_user.id).all()

@router.post("/addresses", response_model=ConsumerAddressResponse)
def add_user_address(
    data: ConsumerAddressCreate,
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db)
):
    # If is_default, clear other defaults
    if data.is_default:
        db.query(ConsumerAddress).filter(ConsumerAddress.user_id == current_user.id).update({"is_default": False})

    # Check if first address, set default
    existing_count = db.query(ConsumerAddress).filter(ConsumerAddress.user_id == current_user.id).count()
    is_def = data.is_default or (existing_count == 0)

    addr = ConsumerAddress(
        user_id=current_user.id,
        label=data.label,
        recipient_name=data.recipient_name,
        phone=data.phone,
        house_building=data.house_building,
        street=data.street,
        area=data.area,
        landmark=data.landmark,
        city=data.city,
        district=data.district,
        state=data.state,
        pin_code=data.pin_code,
        latitude=data.latitude,
        longitude=data.longitude,
        is_default=is_def
    )
    db.add(addr)
    db.commit()
    db.refresh(addr)
    return addr

@router.put("/addresses/{id}/default")
def set_default_address(
    id: int,
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db)
):
    addr = db.query(ConsumerAddress).filter(ConsumerAddress.id == id, ConsumerAddress.user_id == current_user.id).first()
    if not addr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found")

    db.query(ConsumerAddress).filter(ConsumerAddress.user_id == current_user.id).update({"is_default": False})
    addr.is_default = True
    db.commit()
    return {"message": "Default address updated"}

@router.delete("/addresses/{id}")
def delete_user_address(
    id: int,
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db)
):
    addr = db.query(ConsumerAddress).filter(ConsumerAddress.id == id, ConsumerAddress.user_id == current_user.id).first()
    if not addr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found")
    db.delete(addr)
    db.commit()
    return {"message": "Address deleted"}
