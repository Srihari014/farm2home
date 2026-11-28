from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import date

# 1. Price Intelligence
class PriceTrendPoint(BaseModel):
    date: str
    modal_price: float
    min_price: float
    max_price: float

class PriceIntelligenceRequest(BaseModel):
    commodity_name: str
    category: Optional[str] = "Vegetables"
    state: Optional[str] = "Telangana"
    district: Optional[str] = "Rangareddy"

class PriceIntelligenceResponse(BaseModel):
    commodity_name: str
    market_reference_price: float
    suggested_min_price: float
    suggested_max_price: float
    trend_direction: str  # RISING, STABLE, FALLING
    confidence_score: float
    historical_points: List[PriceTrendPoint]
    source_notes: str

# 2. Demand Forecasting
class DemandForecastDay(BaseModel):
    date: str
    day_name: str
    predicted_demand_units: float
    confidence_interval_low: float
    confidence_interval_high: float

class DemandForecastRequest(BaseModel):
    product_id: Optional[int] = None
    commodity_name: str
    historical_weekly_sales: Optional[float] = 100.0

class DemandForecastResponse(BaseModel):
    commodity_name: str
    predicted_7day_total: float
    high_demand_period: str
    recommended_stock_action: str
    forecast_days: List[DemandForecastDay]

# 3. Quality Grading (Computer Vision)
class QualityGradingResponse(BaseModel):
    grade: str  # Grade A (Premium), Grade B (Standard), Grade C (Fair)
    confidence_score: float
    surface_defect_ratio: float
    color_uniformity_score: float
    freshness_index: float
    detected_attributes: Dict[str, Any]
    disclaimer: str

# 4. Spoilage & Unsold Inventory Risk
class SpoilageRiskRequest(BaseModel):
    product_id: int
    harvest_date: str
    shelf_life_days: int
    current_stock: float
    daily_sales_rate: Optional[float] = 10.0

class SpoilageRiskResponse(BaseModel):
    product_id: int
    risk_level: str  # LOW, MODERATE, HIGH, CRITICAL
    days_remaining: int
    estimated_unsold_quantity: float
    recommended_discount_percent: float
    action_advisory: str

# 5. Recommendations
class ProductRecommendationItem(BaseModel):
    product_id: int
    product_name: str
    farmer_name: str
    category: str
    price_per_unit: float
    unit: str
    rating: float
    distance_km: float
    recommendation_reason: str

class RecommendationResponse(BaseModel):
    recommendations: List[ProductRecommendationItem]

# 6. AI Assistant
class AssistantMessage(BaseModel):
    role: str  # user, assistant, system
    content: str

class AssistantChatRequest(BaseModel):
    message: str
    language: Optional[str] = "en"
    context_type: Optional[str] = "GENERAL"  # GENERAL, FARMER_DASHBOARD, CONSUMER_DASHBOARD
    history: Optional[List[AssistantMessage]] = None

class AssistantChatResponse(BaseModel):
    reply: str
    suggested_actions: List[str] = []
    action_url: Optional[str] = None
