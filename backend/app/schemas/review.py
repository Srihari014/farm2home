from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

class ReviewCreate(BaseModel):
    order_id: int
    overall_rating: int = Field(..., ge=1, le=5)
    freshness_rating: int = Field(5, ge=1, le=5)
    quality_rating: int = Field(5, ge=1, le=5)
    packaging_rating: int = Field(5, ge=1, le=5)
    communication_rating: int = Field(5, ge=1, le=5)
    comment: Optional[str] = None
    review_image_url: Optional[str] = None

class ReviewReportRequest(BaseModel):
    reason: str

class ReviewResponse(BaseModel):
    id: int
    order_id: int
    consumer_id: int
    seller_id: int
    product_id: Optional[int] = None
    overall_rating: int
    freshness_rating: int
    quality_rating: int
    packaging_rating: int
    communication_rating: int
    comment: Optional[str] = None
    review_image_url: Optional[str] = None
    is_reported: bool
    report_reason: Optional[str] = None
    is_hidden_by_admin: bool
    created_at: datetime
    consumer_name: Optional[str] = None

    class Config:
        from_attributes = True

class SellerRatingSummary(BaseModel):
    seller_id: int
    average_overall: float
    average_freshness: float
    average_quality: float
    average_packaging: float
    average_communication: float
    total_reviews: int
