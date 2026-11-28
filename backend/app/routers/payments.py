import uuid
import hmac
import hashlib
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.database.models import Order, Payment, User
from app.core.config import settings
from app.core.dependencies import get_current_user, require_consumer

router = APIRouter(prefix="/payments", tags=["Payment Processing & Razorpay Test Integration"])

@router.post("/create-razorpay-order")
def create_payment_order(
    data: dict,
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db)
):
    order_id = data.get("order_id")
    order = db.query(Order).filter(Order.id == order_id, Order.consumer_id == current_user.id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    amount_in_paise = int(order.total_amount * 100)

    # If mock payment enabled or keys are mock
    if settings.USE_MOCK_PAYMENT or "mock" in settings.RAZORPAY_KEY_ID:
        mock_razorpay_order_id = f"order_mock_{uuid.uuid4().hex[:14]}"
        if order.payment:
            order.payment.razorpay_order_id = mock_razorpay_order_id
            db.commit()

        return {
            "mode": "MOCK_TEST_GATEWAY",
            "key_id": settings.RAZORPAY_KEY_ID,
            "amount": amount_in_paise,
            "currency": "INR",
            "razorpay_order_id": mock_razorpay_order_id,
            "order_number": order.order_number,
            "customer_name": current_user.full_name,
            "customer_email": current_user.email,
            "customer_phone": current_user.phone
        }

    # Real Razorpay SDK client in Test Mode
    try:
        import razorpay
        client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
        rzp_order = client.order.create({
            "amount": amount_in_paise,
            "currency": "INR",
            "receipt": order.order_number,
            "notes": {"consumer_id": str(current_user.id)}
        })
        if order.payment:
            order.payment.razorpay_order_id = rzp_order["id"]
            db.commit()

        return {
            "mode": "RAZORPAY_TEST_MODE",
            "key_id": settings.RAZORPAY_KEY_ID,
            "amount": amount_in_paise,
            "currency": "INR",
            "razorpay_order_id": rzp_order["id"],
            "order_number": order.order_number,
            "customer_name": current_user.full_name,
            "customer_email": current_user.email,
            "customer_phone": current_user.phone
        }
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Razorpay order creation failed: {e}")

@router.post("/verify")
def verify_payment(
    data: dict,
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db)
):
    order_id = data.get("order_id")
    razorpay_order_id = data.get("razorpay_order_id")
    razorpay_payment_id = data.get("razorpay_payment_id", f"pay_mock_{uuid.uuid4().hex[:12]}")
    razorpay_signature = data.get("razorpay_signature", "mock_signature_valid")
    simulate_failure = data.get("simulate_failure", False)

    order = db.query(Order).filter(Order.id == order_id, Order.consumer_id == current_user.id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    payment = order.payment
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment record not found")
    if payment.payment_method == "CASH_ON_DELIVERY":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cash on delivery is collected at delivery.")

    if simulate_failure:
        payment.status = "FAILED"
        payment.failure_reason = "Simulated bank payment failure in test mode"
        order.status = "PAYMENT_PENDING"
        db.commit()
        return {"success": False, "message": "Payment failed as simulated", "status": "FAILED"}

    # Mock gateway signature verification
    if settings.USE_MOCK_PAYMENT or "mock" in settings.RAZORPAY_KEY_ID:
        payment.razorpay_order_id = razorpay_order_id
        payment.razorpay_payment_id = razorpay_payment_id
        payment.razorpay_signature = razorpay_signature
        payment.status = "SUCCESSFUL"
        order.status = "CONFIRMED"
        db.commit()
        return {"success": True, "message": "Mock payment successfully verified", "order_status": order.status}

    # Real Razorpay signature verification
    try:
        import razorpay
        client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
        client.utility.verify_payment_signature({
            "razorpay_order_id": razorpay_order_id,
            "razorpay_payment_id": razorpay_payment_id,
            "razorpay_signature": razorpay_signature
        })
        payment.razorpay_order_id = razorpay_order_id
        payment.razorpay_payment_id = razorpay_payment_id
        payment.razorpay_signature = razorpay_signature
        payment.status = "SUCCESSFUL"
        order.status = "CONFIRMED"
        db.commit()
        return {"success": True, "message": "Razorpay payment successfully verified", "order_status": order.status}
    except Exception as e:
        payment.status = "FAILED"
        payment.failure_reason = str(e)
        order.status = "PAYMENT_PENDING"
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid payment signature: {e}")
