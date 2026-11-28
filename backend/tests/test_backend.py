import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_check():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["currency"] == "INR"

def test_admin_login_and_metrics():
    # Login as seeded default admin
    res = client.post("/api/v1/auth/login", json={
        "email": "admin@farm2home.in",
        "password": "Admin@12345"
    })
    assert res.status_code == 200
    token = res.json()["access_token"]
    assert token is not None

    # Fetch admin metrics
    headers = {"Authorization": f"Bearer {token}"}
    m_res = client.get("/api/v1/admin/metrics", headers=headers)
    assert m_res.status_code == 200
    metrics = m_res.json()
    assert "total_farmers" in metrics
    assert "total_products" in metrics

def test_categories_and_products():
    res = client.get("/api/v1/categories/")
    assert res.status_code == 200
    cats = res.json()
    assert len(cats) >= 5

    # Browse products
    p_res = client.get("/api/v1/products/")
    assert p_res.status_code == 200
    prods = p_res.json()
    assert prods["total"] > 0
    assert len(prods["items"]) > 0

def test_location_nearby_farmers():
    # Hyderabad Gachibowli coords
    res = client.get("/api/v1/locations/nearby-farmers?lat=17.4401&lng=78.3489")
    assert res.status_code == 200
    farmers = res.json()
    assert len(farmers) > 0
    assert "distance_km" in farmers[0]
    assert "estimated_delivery_fee" in farmers[0]

def test_ai_price_intelligence():
    res = client.post("/api/v1/ai/price-intelligence", json={
        "commodity_name": "Tomato",
        "state": "Telangana"
    })
    assert res.status_code == 200
    data = res.json()
    assert data["market_reference_price"] > 0
    assert "suggested_min_price" in data
    assert len(data["historical_points"]) > 0

def test_ai_demand_forecasting():
    res = client.post("/api/v1/ai/demand-forecast", json={
        "commodity_name": "Capsicum",
        "historical_weekly_sales": 150.0
    })
    assert res.status_code == 200
    data = res.json()
    assert len(data["forecast_days"]) == 7
    assert data["predicted_7day_total"] > 0

def test_ai_spoilage_risk():
    res = client.post("/api/v1/ai/spoilage-risk", json={
        "product_id": 1,
        "harvest_date": "2026-11-20",
        "shelf_life_days": 6,
        "current_stock": 100.0,
        "daily_sales_rate": 15.0
    })
    assert res.status_code == 200
    data = res.json()
    assert data["risk_level"] in ["LOW", "MODERATE", "HIGH", "CRITICAL"]

def test_ai_quality_grading():
    res = client.post("/api/v1/ai/quality-grade")
    assert res.status_code == 200
    data = res.json()
    assert "grade" in data
    assert "confidence_score" in data
    assert "disclaimer" in data
