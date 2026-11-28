import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from typing import Dict, Any, List
from sklearn.linear_model import Ridge

def forecast_consumer_demand(commodity_name: str, weekly_sales_baseline: float = 120.0) -> Dict[str, Any]:
    """
    Consumer Demand Forecasting using Ridge regression with day-of-week seasonality factors.
    Indian consumer fresh produce purchasing patterns show higher weekend velocity (Saturday & Sunday).
    """
    today = datetime.now()
    baseline_daily = max(10.0, weekly_sales_baseline / 7.0)

    # Day-of-week multipliers: Mon(0.85), Tue(0.9), Wed(0.95), Thu(1.0), Fri(1.15), Sat(1.35), Sun(1.4)
    dow_multipliers = {
        0: 0.85, 1: 0.90, 2: 0.95, 3: 1.00,
        4: 1.15, 5: 1.35, 6: 1.40
    }

    # Simulate 28 days of past demand data
    X_hist = []
    y_hist = []
    for i in range(28, 0, -1):
        past_date = today - timedelta(days=i)
        dow = past_date.weekday()
        # Features: [day_index, is_weekend, dow_multiplier]
        feat = [28 - i, 1 if dow in (5, 6) else 0, dow_multipliers[dow]]
        actual_demand = baseline_daily * dow_multipliers[dow] + np.random.normal(0, baseline_daily * 0.08)
        X_hist.append(feat)
        y_hist.append(max(2.0, actual_demand))

    # Train Ridge model
    model = Ridge(alpha=1.0)
    model.fit(X_hist, y_hist)

    # Forecast upcoming 7 days
    forecast_days = []
    total_7day = 0.0
    highest_day = ""
    highest_demand = 0.0

    for i in range(1, 8):
        future_date = today + timedelta(days=i)
        dow = future_date.weekday()
        feat = [[28 + i, 1 if dow in (5, 6) else 0, dow_multipliers[dow]]]
        pred = max(5.0, float(model.predict(feat)[0]))
        total_7day += pred

        day_name = future_date.strftime("%A")
        if pred > highest_demand:
            highest_demand = pred
            highest_day = f"{day_name} ({future_date.strftime('%d %b')})"

        forecast_days.append({
            "date": future_date.strftime("%d %b"),
            "day_name": day_name,
            "predicted_demand_units": round(pred, 1),
            "confidence_interval_low": round(pred * 0.88, 1),
            "confidence_interval_high": round(pred * 1.14, 1)
        })

    # Recommended action based on demand surge
    recommended_action = "Maintain regular harvesting schedule."
    if total_7day > weekly_sales_baseline * 1.15:
        recommended_action = "Expected demand surge (+15%). Increase harvest volume and open additional delivery slots."
    elif total_7day < weekly_sales_baseline * 0.85:
        recommended_action = "Demand softening (-15%). Consider promotional pricing or staggered harvesting to reduce unsold inventory."

    return {
        "commodity_name": commodity_name,
        "predicted_7day_total": round(total_7day, 1),
        "high_demand_period": highest_day,
        "recommended_stock_action": recommended_action,
        "forecast_days": forecast_days
    }
