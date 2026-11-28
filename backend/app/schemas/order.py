from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

class ConsumerAddressBase(BaseModel):
    label: str = "Home"  # Home, Work, Other
    recipient_name: str
    phone: str
    house_building: str
    street: str
    area: Optional[str] = None
    landmark: Optional[str] = None
    city: str
    district: Optional[str] = None
    state: str
    pin_code: str
    latitude: float
    longitude: float
    is_default: bool = False

class ConsumerAddressCreate(ConsumerAddressBase):
    pass

class ConsumerAddressResponse(ConsumerAddressBase):
    id: int
    user_id: int
    created_at: datetime

    class Config:
        from_attributes = True

class OrderItemCreate(BaseModel):
    product_id: int
    quantity: float = Field(..., gt=0)

class OrderItemResponse(BaseModel):
    id: int
    product_id: int
    product_name: str
    unit: str
    unit_price: float
    quantity: float
    total_price: float

    class Config:
        from_attributes = True

class OrderCreateRequest(BaseModel):
    seller_id: int
    address_id: int
    delivery_slot_id: Optional[int] = None
    scheduled_delivery_date: str
    scheduled_delivery_time_slot: str
    payment_method: str = "MOCK_TEST"  # MOCK_TEST, RAZORPAY, CASH_ON_DELIVERY
    items: List[OrderItemCreate]

class OrderStatusUpdate(BaseModel):
    status: str
    note: Optional[str] = None

class PaymentResponse(BaseModel):
    id: int
    payment_method: str
    transaction_id: Optional[str] = None
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    amount: float
    currency: str
    status: str
    created_at: datetime

    class Config:
        from_attributes = True

class DeliveryResponse(BaseModel):
    id: int
    tracking_number: str
    status: str
    distance_km: float
    estimated_delivery_time: Optional[str] = None
    actual_delivery_time: Optional[str] = None
    delivery_notes: Optional[str] = None
    updated_at: datetime

    class Config:
        from_attributes = True

class OrderResponse(BaseModel):
    id: int
    order_number: str
    consumer_id: int
    seller_id: int
    address_id: int
    scheduled_delivery_date: str
    scheduled_delivery_time_slot: str
    status: str
    subtotal: float
    delivery_fee: float
    platform_fee: float
    total_amount: float
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemResponse] = []
    payment: Optional[PaymentResponse] = None
    delivery: Optional[DeliveryResponse] = None
    consumer_name: Optional[str] = None
    farmer_farm_name: Optional[str] = None

    class Config:
        from_attributes = True
