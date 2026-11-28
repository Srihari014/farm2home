from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime

class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    phone: Optional[str] = None

class ConsumerRegisterRequest(UserBase):
    password: str = Field(..., min_length=6)

class SellerRegisterRequest(UserBase):
    password: str = Field(..., min_length=6)
    farm_name: str
    farm_address: str
    village_town: Optional[str] = None
    district: Optional[str] = None
    state: str
    pin_code: str
    latitude: float
    longitude: float
    main_crops: Optional[str] = None
    bank_account_no: Optional[str] = None
    ifsc_code: Optional[str] = None
    delivery_radius_km: Optional[float] = 25.0
    daily_order_capacity: Optional[int] = 50

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

class UserResponse(UserBase):
    id: int
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class SellerProfileResponse(BaseModel):
    id: int
    user_id: int
    farm_name: str
    farm_address: str
    village_town: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    pin_code: str
    latitude: float
    longitude: float
    main_crops: Optional[str] = None
    bank_account_no: Optional[str] = None
    ifsc_code: Optional[str] = None
    verification_doc_url: Optional[str] = None
    status: str
    delivery_radius_km: float
    daily_order_capacity: int
    created_at: datetime

    class Config:
        from_attributes = True
