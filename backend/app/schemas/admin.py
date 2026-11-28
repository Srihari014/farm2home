from pydantic import BaseModel
from typing import Optional, List, Dict, Any

class AdminStatusUpdate(BaseModel):
    status: str  # APPROVED, REJECTED, SUSPENDED
    notes: Optional[str] = None

class AdminMetrics(BaseModel):
    total_users: int
    total_farmers: int
    total_consumers: int
    total_products: int
    total_orders: int
    completed_orders: int
    pending_orders: int
    cancelled_orders: int
    total_sales_inr: float
    platform_revenue_inr: float
    recent_transactions: List[Dict[str, Any]] = []
    order_status_distribution: Dict[str, int] = {}
    sales_trend_monthly: List[Dict[str, Any]] = []

class AdminFarmerAction(BaseModel):
    status: str
    admin_notes: Optional[str] = None

class AdminProductAction(BaseModel):
    is_approved: bool
    admin_notes: Optional[str] = None

class AdminReviewAction(BaseModel):
    is_hidden_by_admin: bool
    admin_notes: Optional[str] = None

class AdminDeliveryPartnerCreate(BaseModel):
    name: str
    phone: str
    profile_image_url: Optional[str] = None

class AdminDeliveryPartnerUpdate(BaseModel):
    name: str
    phone: str
    profile_image_url: Optional[str] = None
    is_active: bool
    verification_status: Optional[str] = None
