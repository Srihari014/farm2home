from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.dependencies import require_consumer
from app.database.connection import get_db
from app.database.models import Complaint, Order, User, Notification
from app.schemas.complaint import ComplaintCreate

router = APIRouter(prefix="/complaints", tags=["Customer Complaints"])


@router.get("/")
def list_my_complaints(
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db),
):
    reports = db.query(Complaint).filter(
        Complaint.user_id == current_user.id
    ).order_by(desc(Complaint.created_at)).all()
    results = []
    for report in reports:
        order = db.query(Order).filter(Order.id == report.order_id).first() if report.order_id else None
        results.append({
            "id": report.id,
            "order_id": report.order_id,
            "order_number": order.order_number if order else "",
            "farmer_name": order.seller.farm_name if order and order.seller else "",
            "subject": report.subject,
            "description": report.description,
            "status": report.status,
            "admin_notes": report.admin_notes,
            "created_at": report.created_at,
        })
    return results


@router.post("/", status_code=status.HTTP_201_CREATED)
def submit_complaint(
    data: ComplaintCreate,
    current_user: User = Depends(require_consumer),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(
        Order.id == data.order_id,
        Order.consumer_id == current_user.id,
    ).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    complaint = Complaint(
        user_id=current_user.id,
        order_id=order.id,
        subject=data.subject.strip(),
        description=data.description.strip(),
        status="OPEN",
    )
    db.add(complaint)
    db.flush()
    admins = db.query(User).filter(User.role == "ADMIN", User.is_active == True).all()
    farm_name = order.seller.farm_name if order.seller else "the selected farm"
    for admin in admins:
        db.add(Notification(
            user_id=admin.id,
            title="New consumer complaint",
            message=f"{current_user.full_name} reported {farm_name} on order #{order.order_number}: {complaint.subject}",
            notification_type="COMPLAINT",
            link_url="/admin/complaints",
        ))
    db.commit()
    db.refresh(complaint)
    return {
        "id": complaint.id,
        "order_id": complaint.order_id,
        "subject": complaint.subject,
        "status": complaint.status,
        "created_at": complaint.created_at,
    }
