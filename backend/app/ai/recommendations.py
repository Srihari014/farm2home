from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database.models import Product, SellerProfile, Review
from app.routers.locations import calculate_haversine_distance

def generate_personalized_recommendations(
    db: Session,
    consumer_lat: Optional[float] = 17.4401,
    consumer_lng: Optional[float] = 78.3489,
    limit: int = 6
) -> List[Dict[str, Any]]:
    """
    Personalized Geo-Filtered Agricultural Product Recommendations:
    Only recommends products that are actually available and deliverable within the farmer's radius.
    """
    if consumer_lat is None:
        consumer_lat = 17.4401
    if consumer_lng is None:
        consumer_lng = 78.3489

    products = db.query(Product).join(SellerProfile).filter(
        Product.is_available == True,
        Product.is_approved == True,
        Product.stock_quantity > 0,
        SellerProfile.status == "APPROVED"
    ).all()

    candidates = []
    for p in products:
        dist = calculate_haversine_distance(consumer_lat, consumer_lng, p.seller.latitude, p.seller.longitude)
        # Check delivery radius
        if dist > p.seller.delivery_radius_km:
            continue

        avg_rating = db.query(func.avg(Review.overall_rating)).filter(
            Review.seller_id == p.seller_id,
            Review.is_hidden_by_admin == False
        ).scalar() or 5.0

        # Scoring: High rating (+40%), Low distance (+40%), Freshness/Stock (+20%)
        distance_score = max(0.0, 100.0 - dist * 2.0)
        rating_score = (avg_rating / 5.0) * 100.0
        overall_match_score = round(distance_score * 0.45 + rating_score * 0.45 + 10.0, 1)

        primary_image = p.images[0].image_url if p.images else "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400"

        reason = f"Fresh from {p.seller.village_town or p.seller.district} ({dist} km away), rated {round(float(avg_rating), 1)}★"

        candidates.append({
            "product_id": p.id,
            "product_name": p.name,
            "category": p.category.name if p.category else "",
            "price_per_unit": p.price_per_unit,
            "unit": p.unit,
            "stock_quantity": p.stock_quantity,
            "farmer_id": p.seller.id,
            "farmer_name": p.seller.farm_name,
            "distance_km": dist,
            "rating": round(float(avg_rating), 1),
            "match_score": overall_match_score,
            "primary_image": primary_image,
            "recommendation_reason": reason
        })

    # Sort descending by match score
    candidates.sort(key=lambda x: x["match_score"], reverse=True)
    return candidates[:limit]
