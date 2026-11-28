from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from app.database.connection import get_db
from app.database.models import Review, Order, User, SellerProfile
from app.schemas.review import ReviewCreate, ReviewResponse, ReviewReportRequest
from app.core.dependencies import require_consumer, get_current_user

router = APIRouter(prefix="/reviews", tags=["Verified Purchase Reviews & Ratings"])

@router.post("/", response_model=ReviewResponse, status_code=status.HTTP_201_CREATED)
def submit_verified_review(
    data: ReviewCreate,
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db)
):
    # Rule 1 & 2: Check order ownership and DELIVERED status
    order = db.query(Order).filter(
        Order.id == data.order_id,
        Order.consumer_id == current_user.id
    ).first()

    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found or does not belong to you."
        )

    if order.status != "DELIVERED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Reviews can only be submitted after successful delivery (Current status: {order.status})."
        )

    # Rule 3: Prevent duplicate review for the same order
    existing_review = db.query(Review).filter(Review.order_id == order.id).first()
    if existing_review:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You have already submitted a review for this order."
        )

    review = Review(
        order_id=order.id,
        consumer_id=current_user.id,
        seller_id=order.seller_id,
        product_id=order.items[0].product_id if order.items else None,
        overall_rating=data.overall_rating,
        freshness_rating=data.freshness_rating,
        quality_rating=data.quality_rating,
        packaging_rating=data.packaging_rating,
        communication_rating=data.communication_rating,
        comment=data.comment,
        review_image_url=data.review_image_url
    )
    db.add(review)
    db.commit()
    db.refresh(review)

    return {
        "id": review.id,
        "order_id": review.order_id,
        "consumer_id": review.consumer_id,
        "seller_id": review.seller_id,
        "product_id": review.product_id,
        "overall_rating": review.overall_rating,
        "freshness_rating": review.freshness_rating,
        "quality_rating": review.quality_rating,
        "packaging_rating": review.packaging_rating,
        "communication_rating": review.communication_rating,
        "comment": review.comment,
        "review_image_url": review.review_image_url,
        "is_reported": review.is_reported,
        "report_reason": review.report_reason,
        "is_hidden_by_admin": review.is_hidden_by_admin,
        "created_at": review.created_at,
        "consumer_name": current_user.full_name
    }

@router.get("/seller/{seller_id}")
def get_seller_reviews(seller_id: int, db: Session = Depends(get_db)):
    reviews = db.query(Review).filter(
        Review.seller_id == seller_id,
        Review.is_hidden_by_admin == False
    ).order_by(desc(Review.created_at)).all()

    avg_overall = db.query(func.avg(Review.overall_rating)).filter(Review.seller_id == seller_id, Review.is_hidden_by_admin == False).scalar() or 5.0
    avg_freshness = db.query(func.avg(Review.freshness_rating)).filter(Review.seller_id == seller_id, Review.is_hidden_by_admin == False).scalar() or 5.0
    avg_quality = db.query(func.avg(Review.quality_rating)).filter(Review.seller_id == seller_id, Review.is_hidden_by_admin == False).scalar() or 5.0
    avg_packaging = db.query(func.avg(Review.packaging_rating)).filter(Review.seller_id == seller_id, Review.is_hidden_by_admin == False).scalar() or 5.0
    avg_comm = db.query(func.avg(Review.communication_rating)).filter(Review.seller_id == seller_id, Review.is_hidden_by_admin == False).scalar() or 5.0

    items = [{
        "id": r.id,
        "order_id": r.order_id,
        "consumer_name": r.consumer.full_name if r.consumer else "Verified Buyer",
        "overall_rating": r.overall_rating,
        "freshness_rating": r.freshness_rating,
        "quality_rating": r.quality_rating,
        "packaging_rating": r.packaging_rating,
        "communication_rating": r.communication_rating,
        "comment": r.comment,
        "review_image_url": r.review_image_url,
        "created_at": r.created_at
    } for r in reviews]

    return {
        "seller_id": seller_id,
        "total_reviews": len(reviews),
        "average_overall": round(float(avg_overall), 1),
        "average_freshness": round(float(avg_freshness), 1),
        "average_quality": round(float(avg_quality), 1),
        "average_packaging": round(float(avg_packaging), 1),
        "average_communication": round(float(avg_comm), 1),
        "reviews": items
    }

@router.post("/{id}/report")
def report_review(
    id: int,
    data: ReviewReportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    review = db.query(Review).filter(Review.id == id).first()
    if not review:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")

    review.is_reported = True
    review.report_reason = data.reason
    db.commit()
    return {"message": "Review has been reported to administrators for moderation."}
