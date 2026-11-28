from datetime import datetime, date
from typing import Dict, Any

def evaluate_spoilage_risk(
    harvest_date_str: str,
    shelf_life_days: int,
    current_stock: float,
    daily_sales_rate: float = 12.0
) -> Dict[str, Any]:
    """
    Evaluates perishable harvest spoilage and unsold inventory risk.
    """
    try:
        if isinstance(harvest_date_str, (date, datetime)):
            h_date = harvest_date_str if isinstance(harvest_date_str, date) else harvest_date_str.date()
        else:
            h_date = datetime.strptime(harvest_date_str[:10], "%Y-%m-%d").date()
    except Exception:
        h_date = date.today()

    today = date.today()
    days_elapsed = max(0, (today - h_date).days)
    days_remaining = max(0, shelf_life_days - days_elapsed)

    # Calculate expected consumption before expiry
    projected_consumption = daily_sales_rate * days_remaining
    estimated_unsold = max(0.0, round(current_stock - projected_consumption, 1))

    # Risk categorization
    if days_remaining <= 1 or (days_remaining <= 2 and estimated_unsold > current_stock * 0.4):
        risk_level = "CRITICAL"
        recommended_discount = 30.0
        advisory = (
            f"High risk of post-harvest loss! Only {days_remaining} day(s) remaining with ~{estimated_unsold} units "
            "projected unsold. Recommended action: Offer immediate 30% Flash Sale or bundle into family harvest packs."
        )
    elif days_remaining <= 3 or estimated_unsold > current_stock * 0.3:
        risk_level = "HIGH"
        recommended_discount = 20.0
        advisory = (
            f"Moderate-to-high spoilage risk with {days_remaining} day(s) shelf life left. "
            "Recommended action: Offer 20% discount on orders above 5 kg to accelerate stock depletion."
        )
    elif days_remaining <= 5 or estimated_unsold > 0:
        risk_level = "MODERATE"
        recommended_discount = 10.0
        advisory = (
            f"{days_remaining} days remaining. Stock moving moderately. "
            "Recommended action: Feature product on nearby consumer recommendations."
        )
    else:
        risk_level = "LOW"
        recommended_discount = 0.0
        advisory = "Harvest is very fresh with ample shelf life. Regular pricing and standard fulfillment recommended."

    return {
        "risk_level": risk_level,
        "days_elapsed": days_elapsed,
        "days_remaining": days_remaining,
        "current_stock": current_stock,
        "estimated_unsold_quantity": estimated_unsold,
        "recommended_discount_percent": recommended_discount,
        "action_advisory": advisory,
        "disclaimer": "Advisory risk estimation based on harvest date, category averages, and sales velocity. Not a guaranteed shelf-life measurement."
    }
