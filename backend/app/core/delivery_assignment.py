from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database.models import Delivery, DeliveryPartner, Order

ACTIVE_ORDER_STATES = [
    "ORDER_PLACED", "CONFIRMED", "ACCEPTED_BY_SELLER", "PREPARING",
    "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"
]
TERMINAL_ORDER_STATES = ["DELIVERED", "CANCELLED", "REFUNDED", "REJECTED_BY_SELLER"]


def _least_loaded_partner(db: Session):
    partners = db.query(DeliveryPartner).filter(
        DeliveryPartner.is_active == True,
        DeliveryPartner.verification_status == "VERIFIED",
    ).order_by(DeliveryPartner.id.asc()).all()
    if not partners:
        return None

    loads = {}
    for partner in partners:
        loads[partner.id] = db.query(func.count(Delivery.id)).join(
            Order, Delivery.order_id == Order.id
        ).filter(
            Delivery.delivery_partner_id == partner.id,
            Order.status.in_(ACTIVE_ORDER_STATES)
        ).scalar() or 0
    return min(partners, key=lambda partner: (loads[partner.id], partner.id))


def assign_delivery_partner(db: Session, delivery: Delivery):
    if delivery.delivery_partner_id:
        return delivery.partner
    partner = _least_loaded_partner(db)
    if partner:
        delivery.partner = partner
        delivery.status = "ASSIGNED"
    return partner


def assign_unassigned_deliveries(db: Session):
    waiting = db.query(Delivery).join(
        Order, Delivery.order_id == Order.id
    ).filter(
        Delivery.delivery_partner_id.is_(None),
        Order.status.notin_(TERMINAL_ORDER_STATES)
    ).order_by(Delivery.id.asc()).all()

    assigned = 0
    for delivery in waiting:
        if assign_delivery_partner(db, delivery):
            assigned += 1
            db.flush()
    db.flush()
    return assigned