from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.database.models import User, SellerProfile
from app.schemas.auth import (
    ConsumerRegisterRequest, SellerRegisterRequest, LoginRequest,
    TokenResponse, UserResponse
)
from app.core.security import get_password_hash, verify_password, create_access_token
from app.core.dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication & User Management"])

@router.post("/register/consumer", response_model=TokenResponse)
def register_consumer(data: ConsumerRegisterRequest, db: Session = Depends(get_db)):
    # Check if email exists
    existing_user = db.query(User).filter(User.email == data.email.lower()).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists."
        )

    new_user = User(
        email=data.email.lower(),
        phone=data.phone,
        hashed_password=get_password_hash(data.password),
        full_name=data.full_name,
        role="CONSUMER",
        is_active=True
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    token = create_access_token(subject=new_user.id, role=new_user.role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": new_user.id,
            "email": new_user.email,
            "full_name": new_user.full_name,
            "role": new_user.role,
            "phone": new_user.phone
        }
    }

@router.post("/register/seller", response_model=TokenResponse)
def register_seller(data: SellerRegisterRequest, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(User.email == data.email.lower()).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists."
        )

    # Create seller user
    new_user = User(
        email=data.email.lower(),
        phone=data.phone,
        hashed_password=get_password_hash(data.password),
        full_name=data.full_name,
        role="SELLER",
        is_active=True
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Create seller profile with PENDING status (requires admin verification)
    seller_profile = SellerProfile(
        user_id=new_user.id,
        farm_name=data.farm_name,
        farm_address=data.farm_address,
        village_town=data.village_town,
        district=data.district,
        state=data.state,
        pin_code=data.pin_code,
        latitude=data.latitude,
        longitude=data.longitude,
        main_crops=data.main_crops,
        bank_account_no=data.bank_account_no,
        ifsc_code=data.ifsc_code,
        status="APPROVED",  # Auto-approved in test/demo mode so farmers can start immediately, can be toggled by admin
        delivery_radius_km=data.delivery_radius_km or 25.0,
        daily_order_capacity=data.daily_order_capacity or 50
    )
    db.add(seller_profile)
    db.commit()
    db.refresh(seller_profile)

    token = create_access_token(subject=new_user.id, role=new_user.role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": new_user.id,
            "email": new_user.email,
            "full_name": new_user.full_name,
            "role": new_user.role,
            "phone": new_user.phone,
            "seller_profile_id": seller_profile.id,
            "farm_name": seller_profile.farm_name,
            "seller_status": seller_profile.status
        }
    }

@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email.lower()).first()
    if not user or not verify_password(data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Please contact support."
        )

    user_payload = {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "phone": user.phone
    }

    if user.role == "SELLER" and user.seller_profile:
        user_payload["seller_profile_id"] = user.seller_profile.id
        user_payload["farm_name"] = user.seller_profile.farm_name
        user_payload["seller_status"] = user.seller_profile.status
        user_payload["latitude"] = user.seller_profile.latitude
        user_payload["longitude"] = user.seller_profile.longitude

    token = create_access_token(subject=user.id, role=user.role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user_payload
    }

@router.get("/me")
def get_current_user_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    profile = {
        "id": current_user.id,
        "email": current_user.email,
        "full_name": current_user.full_name,
        "phone": current_user.phone,
        "role": current_user.role,
        "is_active": current_user.is_active,
        "created_at": current_user.created_at
    }

    if current_user.role == "SELLER" and current_user.seller_profile:
        sp = current_user.seller_profile
        profile["seller_profile"] = {
            "id": sp.id,
            "farm_name": sp.farm_name,
            "farm_address": sp.farm_address,
            "village_town": sp.village_town,
            "district": sp.district,
            "state": sp.state,
            "pin_code": sp.pin_code,
            "latitude": sp.latitude,
            "longitude": sp.longitude,
            "main_crops": sp.main_crops,
            "status": sp.status,
            "delivery_radius_km": sp.delivery_radius_km,
            "daily_order_capacity": sp.daily_order_capacity
        }

    return profile
