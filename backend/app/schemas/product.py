from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import date, datetime

class CategoryBase(BaseModel):
    name: str
    slug: str
    description: Optional[str] = None
    image_url: Optional[str] = None

class CategoryCreate(CategoryBase):
    pass

class CategoryResponse(CategoryBase):
    id: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class ProductImageResponse(BaseModel):
    id: int
    image_url: str
    is_primary: bool

    class Config:
        from_attributes = True

class ProductBase(BaseModel):
    name: str
    category_id: int
    description: Optional[str] = None
    unit: str = "kg"  # kg, gram, litre, bunch, piece
    price_per_unit: float = Field(..., gt=0)
    min_order_quantity: float = Field(1.0, gt=0)
    stock_quantity: float = Field(..., ge=0)
    harvest_date: Optional[date] = None
    shelf_life_days: int = Field(5, ge=1)
    quality_grade: str = "A"

class ProductCreate(ProductBase):
    image_urls: Optional[List[str]] = []

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    category_id: Optional[int] = None
    description: Optional[str] = None
    unit: Optional[str] = None
    price_per_unit: Optional[float] = None
    min_order_quantity: Optional[float] = None
    stock_quantity: Optional[float] = None
    harvest_date: Optional[date] = None
    shelf_life_days: Optional[int] = None
    quality_grade: Optional[str] = None
    is_available: Optional[bool] = None
    image_urls: Optional[List[str]] = None

class ProductStockUpdate(BaseModel):
    quantity_change: float  # Positive to add stock, negative to reduce
    reason: str

class ProductResponse(ProductBase):
    id: int
    seller_id: int
    is_available: bool
    is_approved: bool
    created_at: datetime
    updated_at: datetime
    images: List[ProductImageResponse] = []
    seller_farm_name: Optional[str] = None
    seller_district: Optional[str] = None
    seller_rating: Optional[float] = None
    distance_km: Optional[float] = None

    class Config:
        from_attributes = True

class DeliverySlotCreate(BaseModel):
    day_of_week: int = -1
    start_time: str
    end_time: str
    slot_label: str
    max_capacity: int = 15

class DeliverySlotResponse(DeliverySlotCreate):
    id: int
    seller_id: int
    is_active: bool

    class Config:
        from_attributes = True
