import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from typing import Optional, List
from datetime import datetime
from pathlib import Path

from app.database.connection import get_db
from app.database.models import (
    User, SellerProfile, Product, Order, OrderItem, Delivery, DeliveryPartner,
    Payment, Review, Complaint, Category, Notification
)
from app.schemas.admin import (
    AdminMetrics, AdminFarmerAction, AdminProductAction, AdminReviewAction,
    AdminDeliveryPartnerCreate, AdminDeliveryPartnerUpdate
)
from app.core.delivery_assignment import assign_unassigned_deliveries
from app.core.dependencies import require_admin
from app.core.config import settings

router = APIRouter(prefix="/admin", tags=["Platform Administration & Oversight"])

@router.get("/metrics")
def get_admin_metrics(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    total_users = db.query(func.count(User.id)).scalar() or 0
    total_farmers = db.query(func.count(SellerProfile.id)).scalar() or 0
    total_consumers = db.query(func.count(User.id)).filter(User.role == "CONSUMER").scalar() or 0
    total_products = db.query(func.count(Product.id)).scalar() or 0

    total_orders = db.query(func.count(Order.id)).scalar() or 0
    completed_orders = db.query(func.count(Order.id)).filter(Order.status == "DELIVERED").scalar() or 0
    pending_orders = db.query(func.count(Order.id)).filter(
        Order.status.in_(["ORDER_PLACED", "PAYMENT_PENDING", "CONFIRMED", "ACCEPTED_BY_SELLER", "PREPARING", "OUT_FOR_DELIVERY"])
    ).scalar() or 0
    cancelled_orders = db.query(func.count(Order.id)).filter(Order.status.in_(["CANCELLED", "REFUNDED", "REJECTED_BY_SELLER"])).scalar() or 0

    total_sales_inr = db.query(func.sum(Order.subtotal)).filter(Order.status == "DELIVERED").scalar() or 0.0
    platform_revenue_inr = db.query(func.sum(Order.platform_fee)).filter(Order.status == "DELIVERED").scalar() or 0.0

    # Order status breakdown
    statuses = ["PAYMENT_PENDING", "ORDER_PLACED", "CONFIRMED", "ACCEPTED_BY_SELLER", "PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUNDED", "REJECTED_BY_SELLER"]
    status_distribution = {}
    for st in statuses:
        status_distribution[st] = db.query(func.count(Order.id)).filter(Order.status == st).scalar() or 0

    # Recent transactions
    recent_pmts = db.query(Payment).order_by(desc(Payment.created_at)).limit(8).all()
    recent_transactions = [{
        "id": p.id,
        "transaction_id": p.transaction_id,
        "order_number": p.order.order_number if p.order else "",
        "customer": p.order.consumer.full_name if p.order and p.order.consumer else "",
        "farmer": p.order.seller.farm_name if p.order and p.order.seller else "",
        "amount": p.amount,
        "method": p.payment_method,
        "status": p.status,
        "created_at": p.created_at
    } for p in recent_pmts]

    # Top selling products
    top_products = db.query(
        OrderItem.product_name,
        func.sum(OrderItem.quantity).label("sold"),
        func.sum(OrderItem.total_price).label("revenue")
    ).join(Order).filter(Order.status == "DELIVERED").group_by(OrderItem.product_name).order_by(desc("sold")).limit(5).all()

    top_prods_list = [{"name": tp[0], "sold": float(tp[1]), "revenue": float(tp[2])} for tp in top_products]

    # Monthly chart values use persisted orders so the dashboard reflects this marketplace.
    now = datetime.now()
    current_month_index = now.year * 12 + now.month - 1
    chart_data = []
    for offset in reversed(range(6)):
        month_index = current_month_index - offset
        year, zero_based_month = divmod(month_index, 12)
        month_start = datetime(year, zero_based_month + 1, 1)
        next_month_index = month_index + 1
        next_year, next_zero_based_month = divmod(next_month_index, 12)
        next_month = datetime(next_year, next_zero_based_month + 1, 1)
        month_orders = db.query(func.count(Order.id)).filter(
            Order.created_at >= month_start, Order.created_at < next_month
        ).scalar() or 0
        month_sales = db.query(func.sum(Order.subtotal)).filter(
            Order.status == "DELIVERED",
            Order.created_at >= month_start,
            Order.created_at < next_month,
        ).scalar() or 0.0
        chart_data.append({
            "month": month_start.strftime("%b %Y"),
            "sales": round(float(month_sales), 2),
            "orders": int(month_orders),
        })

    return {
        "total_users": total_users,
        "total_farmers": total_farmers,
        "total_consumers": total_consumers,
        "total_products": total_products,
        "total_orders": total_orders,
        "completed_orders": completed_orders,
        "pending_orders": pending_orders,
        "cancelled_orders": cancelled_orders,
        "total_sales_inr": round(float(total_sales_inr), 2),
        "platform_revenue_inr": round(float(platform_revenue_inr), 2),
        "order_status_distribution": status_distribution,
        "recent_transactions": recent_transactions,
        "top_selling_products": top_prods_list,
        "sales_trend_monthly": chart_data
    }

@router.get("/farmers")
def list_farmers(
    status_filter: Optional[str] = Query(None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    query = db.query(SellerProfile)
    if status_filter and status_filter != "ALL":
        query = query.filter(SellerProfile.status == status_filter)

    farmers = query.order_by(desc(SellerProfile.created_at)).all()
    results = []
    for f in farmers:
        prod_count = db.query(func.count(Product.id)).filter(Product.seller_id == f.id).scalar() or 0
        order_count = db.query(func.count(Order.id)).filter(Order.seller_id == f.id).scalar() or 0
        avg_rating = db.query(func.avg(Review.overall_rating)).filter(Review.seller_id == f.id).scalar() or 5.0

        results.append({
            "id": f.id,
            "user_id": f.user_id,
            "full_name": f.user.full_name if f.user else "",
            "email": f.user.email if f.user else "",
            "phone": f.user.phone if f.user else "",
            "farm_name": f.farm_name,
            "farm_address": f.farm_address,
            "village_town": f.village_town,
            "district": f.district,
            "state": f.state,
            "pin_code": f.pin_code,
            "latitude": f.latitude,
            "longitude": f.longitude,
            "main_crops": f.main_crops,
            "bank_account_no": f.bank_account_no,
            "ifsc_code": f.ifsc_code,
            "status": f.status,
            "admin_notes": f.admin_notes,
            "delivery_radius_km": f.delivery_radius_km,
            "daily_order_capacity": f.daily_order_capacity,
            "products_count": prod_count,
            "orders_count": order_count,
            "average_rating": round(float(avg_rating), 1),
            "created_at": f.created_at
        })
    return results

@router.put("/farmers/{id}/status")
def update_farmer_status(
    id: int,
    action: AdminFarmerAction,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    farmer = db.query(SellerProfile).filter(SellerProfile.id == id).first()
    if not farmer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farmer not found")

    valid_statuses = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED", "REMOVED"]
    if action.status not in valid_statuses:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid status: {action.status}")

    farmer.status = action.status
    if action.admin_notes:
        farmer.admin_notes = action.admin_notes

    db.commit()
    return {"message": f"Farmer status updated to {action.status}", "farmer_id": farmer.id}

@router.get("/consumers")
def list_consumers(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    consumers = db.query(User).filter(User.role == "CONSUMER").order_by(desc(User.created_at)).all()
    results = []
    for c in consumers:
        order_count = db.query(func.count(Order.id)).filter(Order.consumer_id == c.id).scalar() or 0
        total_spent = db.query(func.sum(Order.total_amount)).filter(
            Order.consumer_id == c.id,
            Order.status == "DELIVERED"
        ).scalar() or 0.0

        results.append({
            "id": c.id,
            "full_name": c.full_name,
            "email": c.email,
            "phone": c.phone,
            "is_active": c.is_active,
            "orders_count": order_count,
            "total_spent_inr": round(float(total_spent), 2),
            "created_at": c.created_at
        })
    return results

@router.get("/orders")
def list_all_orders(
    status_filter: Optional[str] = Query(None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    query = db.query(Order)
    if status_filter and status_filter != "ALL":
        query = query.filter(Order.status == status_filter)

    orders = query.order_by(desc(Order.created_at)).all()
    results = []
    for o in orders:
        results.append({
            "id": o.id,
            "order_number": o.order_number,
            "consumer_name": o.consumer.full_name if o.consumer else "",
            "farmer_name": o.seller.farm_name if o.seller else "",
            "total_amount": o.total_amount,
            "status": o.status,
            "payment_status": o.payment.status if o.payment else "PENDING",
            "payment_method": o.payment.payment_method if o.payment else "",
            "scheduled_date": o.scheduled_delivery_date,
            "created_at": o.created_at
        })
    return results

@router.get("/products")
def list_admin_products(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    prods = db.query(Product).order_by(desc(Product.created_at)).all()
    results = []
    for p in prods:
        results.append({
            "id": p.id,
            "name": p.name,
            "category_name": p.category.name if p.category else "",
            "farmer_name": p.seller.farm_name if p.seller else "",
            "producer_name": p.seller.user.full_name if p.seller and p.seller.user else "",
            "price_per_unit": p.price_per_unit,
            "unit": p.unit,
            "stock_quantity": p.stock_quantity,
            "is_available": p.is_available,
            "is_approved": p.is_approved,
            "quality_grade": p.quality_grade,
            "created_at": p.created_at
        })
    return results

@router.put("/products/{id}/approval")
def toggle_product_approval(
    id: int,
    action: AdminProductAction,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    prod = db.query(Product).filter(Product.id == id).first()
    if not prod:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    prod.is_approved = action.is_approved
    db.commit()
    return {"message": f"Product approval set to {action.is_approved}", "product_id": prod.id}

@router.get("/delivery-partners")
def list_delivery_partners(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    partners = db.query(DeliveryPartner).order_by(DeliveryPartner.name.asc()).all()
    active_order_states = [
        "ORDER_PLACED", "CONFIRMED", "ACCEPTED_BY_SELLER", "PREPARING",
        "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"
    ]
    return [{
        "id": partner.id,
        "name": partner.name,
        "phone": partner.phone,
        "profile_image_url": partner.profile_image_url,
        "is_active": partner.is_active,
        "verification_status": partner.verification_status,
        "verification_document_type": partner.verification_document_type,
        "verification_document_name": partner.verification_document_name,
        "has_verification_document": bool(partner.verification_document_path),
        "active_order_count": db.query(func.count(Delivery.id))
            .join(Order, Delivery.order_id == Order.id)
            .filter(
                Delivery.delivery_partner_id == partner.id,
                Order.status.in_(active_order_states)
            ).scalar() or 0,
        "created_at": partner.created_at,
    } for partner in partners]


@router.post("/delivery-partners", status_code=status.HTTP_201_CREATED)
def create_delivery_partner(
    name: str = Form(...),
    phone: str = Form(...),
    profile_image_url: Optional[str] = Form(None),
    verification_document_type: str = Form(...),
    verification_document: UploadFile = File(...),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not name.strip() or not phone.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Name and phone are required")
    if not profile_image_url or not profile_image_url.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A delivery partner profile photo is required")
    allowed_documents = {"AADHAAR", "PASSPORT", "DRIVING_LICENSE", "PAN"}
    if verification_document_type not in allowed_documents:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Choose Aadhaar, passport, driving license, or PAN")
    allowed_mime = {
        "application/pdf": ".pdf",
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
    }
    extension = allowed_mime.get((verification_document.content_type or "").lower())
    if not extension:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Proof must be a PDF, JPG, PNG, or WEBP image")
    content = verification_document.file.read(10 * 1024 * 1024 + 1)
    if not content or len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Proof file must be smaller than 10 MB")
    storage_dir = os.path.join(os.path.dirname(settings.UPLOAD_DIR), "private_uploads", "delivery_partners")
    os.makedirs(storage_dir, exist_ok=True)
    stored_name = uuid.uuid4().hex + extension
    stored_path = os.path.join(storage_dir, stored_name)
    with open(stored_path, "wb") as destination:
        destination.write(content)

    partner = DeliveryPartner(
        name=name.strip(),
        phone=phone.strip(),
        profile_image_url=profile_image_url.strip() if profile_image_url else None,
        verification_document_path=stored_path,
        verification_document_name=os.path.basename(verification_document.filename or ("proof" + extension)),
        verification_document_type=verification_document_type,
        verification_status="PENDING",
        is_active=False,
    )
    db.add(partner)
    db.commit()
    db.refresh(partner)
    return {
        "id": partner.id,
        "name": partner.name,
        "phone": partner.phone,
        "profile_image_url": partner.profile_image_url,
        "is_active": partner.is_active,
        "verification_status": partner.verification_status,
        "message": "Delivery partner added for document review. Orders will be assigned after verification.",
    }


@router.get("/delivery-partners/{partner_id}/verification-document")
def get_delivery_partner_verification_document(
    partner_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    partner = db.query(DeliveryPartner).filter(DeliveryPartner.id == partner_id).first()
    if not partner or not partner.verification_document_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Verification document not found")
    path = Path(partner.verification_document_path).resolve()
    private_root = (Path(os.path.dirname(settings.UPLOAD_DIR)) / "private_uploads" / "delivery_partners").resolve()
    if private_root not in path.parents or not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Verification document not found")
    media_type = "application/pdf" if path.suffix.lower() == ".pdf" else "image/" + path.suffix.lower().lstrip(".")
    if media_type == "image/jpg":
        media_type = "image/jpeg"
    return FileResponse(str(path), media_type=media_type)


@router.put("/delivery-partners/{partner_id}")
def update_delivery_partner(
    partner_id: int,
    data: AdminDeliveryPartnerUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    partner = db.query(DeliveryPartner).filter(DeliveryPartner.id == partner_id).first()
    if not partner:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Delivery partner not found")
    if not data.name.strip() or not data.phone.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Name and phone are required")

    partner.name = data.name.strip()
    partner.phone = data.phone.strip()
    partner.profile_image_url = data.profile_image_url.strip() if data.profile_image_url else None
    if data.verification_status is not None:
        if data.verification_status not in {"PENDING", "VERIFIED", "REJECTED"}:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid verification status")
        if data.verification_status == "VERIFIED" and not partner.verification_document_path:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A proof document is required before verification")
        partner.verification_status = data.verification_status
    partner.is_active = bool(data.is_active) and partner.verification_status == "VERIFIED"
    db.flush()

    if not partner.is_active:
        waiting_assignments = db.query(Delivery).join(Order, Delivery.order_id == Order.id).filter(
            Delivery.delivery_partner_id == partner.id,
            Delivery.status == "ASSIGNED",
            Order.status.in_(["ORDER_PLACED", "CONFIRMED", "ACCEPTED_BY_SELLER", "PREPARING", "READY_FOR_PICKUP"])
        ).all()
        for delivery in waiting_assignments:
            delivery.delivery_partner_id = None
            delivery.status = "PENDING"

    assigned_count = assign_unassigned_deliveries(db) if partner.is_active else 0
    db.commit()
    return {
        "message": "Delivery partner updated.",
        "assigned_orders": assigned_count,
        "verification_status": partner.verification_status,
        "is_active": partner.is_active,
    }

@router.get("/complaints")
def list_farmer_complaints(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    complaints = db.query(Complaint).order_by(desc(Complaint.created_at)).all()
    farmer_groups = {}
    unassigned = []

    for complaint in complaints:
        order = db.query(Order).filter(Order.id == complaint.order_id).first() if complaint.order_id else None
        farmer = order.seller if order else None
        issue = {
            "id": complaint.id,
            "subject": complaint.subject,
            "description": complaint.description,
            "status": complaint.status,
            "admin_notes": complaint.admin_notes,
            "created_at": complaint.created_at,
            "customer_name": complaint.user.full_name if complaint.user else "Customer",
            "customer_email": complaint.user.email if complaint.user else "",
            "order_number": order.order_number if order else "",
        }
        if not farmer:
            unassigned.append(issue)
            continue

        if farmer.id not in farmer_groups:
            farmer_groups[farmer.id] = {
                "farmer": {
                    "id": farmer.id,
                    "user_id": farmer.user_id,
                    "full_name": farmer.user.full_name if farmer.user else "",
                    "email": farmer.user.email if farmer.user else "",
                    "phone": farmer.user.phone if farmer.user else "",
                    "farm_name": farmer.farm_name,
                    "farm_address": farmer.farm_address,
                    "village_town": farmer.village_town,
                    "district": farmer.district,
                    "state": farmer.state,
                    "main_crops": farmer.main_crops,
                    "status": farmer.status,
                    "created_at": farmer.user.created_at if farmer.user else None,
                },
                "complaint_count": 0,
                "complaints": [],
                "harvest_history": [],
                "recent_orders": [],
            }
        farmer_groups[farmer.id]["complaint_count"] += 1
        farmer_groups[farmer.id]["complaints"].append(issue)

    for farmer_id, group in farmer_groups.items():
        products = db.query(Product).filter(Product.seller_id == farmer_id).order_by(desc(Product.created_at)).all()
        group["harvest_history"] = [{
            "id": product.id,
            "name": product.name,
            "price_per_unit": product.price_per_unit,
            "unit": product.unit,
            "stock_quantity": product.stock_quantity,
            "harvest_date": product.harvest_date,
            "is_available": product.is_available,
            "is_approved": product.is_approved,
            "created_at": product.created_at,
        } for product in products]

        orders = db.query(Order).filter(Order.seller_id == farmer_id).order_by(desc(Order.created_at)).limit(8).all()
        group["recent_orders"] = [{
            "order_number": order.order_number,
            "status": order.status,
            "created_at": order.created_at,
            "items": [{
                "product_name": item.product_name,
                "quantity": item.quantity,
                "unit": item.unit,
            } for item in order.items],
        } for order in orders]

    return {"farmers": list(farmer_groups.values()), "unassigned": unassigned}


@router.get("/reviews/reported")
def list_reported_reviews(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    reviews = db.query(Review).filter(Review.is_reported == True).all()
    return [{
        "id": r.id,
        "order_id": r.order_id,
        "consumer_name": r.consumer.full_name if r.consumer else "",
        "seller_farm": r.seller.farm_name if r.seller else "",
        "overall_rating": r.overall_rating,
        "comment": r.comment,
        "report_reason": r.report_reason,
        "is_hidden_by_admin": r.is_hidden_by_admin,
        "created_at": r.created_at
    } for r in reviews]

@router.put("/reviews/{id}/visibility")
def toggle_review_visibility(
    id: int,
    action: AdminReviewAction,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    rev = db.query(Review).filter(Review.id == id).first()
    if not rev:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")

    rev.is_hidden_by_admin = action.is_hidden_by_admin
    db.commit()
    return {"message": f"Review hidden status set to {action.is_hidden_by_admin}", "review_id": rev.id}
