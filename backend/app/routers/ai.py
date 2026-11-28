import os
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Query
from sqlalchemy.orm import Session
from typing import Optional

from app.database.connection import get_db
from app.database.models import User, Product, AIPrediction
from app.schemas.ai import (
    PriceIntelligenceRequest, PriceIntelligenceResponse,
    DemandForecastRequest, DemandForecastResponse,
    QualityGradingResponse, SpoilageRiskRequest, SpoilageRiskResponse,
    RecommendationResponse, AssistantChatRequest, AssistantChatResponse
)
from app.core.config import settings
from app.core.dependencies import get_current_user, get_optional_current_user

from app.ai.price_prediction import analyze_market_price
from app.ai.demand_forecasting import forecast_consumer_demand
from app.ai.quality_grading import assess_product_quality_vision
from app.ai.spoilage_prediction import evaluate_spoilage_risk
from app.ai.recommendations import generate_personalized_recommendations
from app.ai.assistant import process_assistant_query

router = APIRouter(prefix="/ai", tags=["Farm2Home AI & Machine Learning Hub"])

# 1. Price Intelligence
@router.post("/price-intelligence", response_model=PriceIntelligenceResponse)
def get_price_intelligence(data: PriceIntelligenceRequest, db: Session = Depends(get_db)):
    result = analyze_market_price(
        commodity_name=data.commodity_name,
        state=data.state or "Telangana",
        district=data.district or "Rangareddy"
    )
    return result

# 2. Demand Forecasting
@router.post("/demand-forecast", response_model=DemandForecastResponse)
def get_demand_forecast(data: DemandForecastRequest, db: Session = Depends(get_db)):
    result = forecast_consumer_demand(
        commodity_name=data.commodity_name,
        weekly_sales_baseline=data.historical_weekly_sales or 120.0
    )
    return result

# 3. Computer Vision Quality Grading
@router.post("/quality-grade", response_model=QualityGradingResponse)
def analyze_produce_quality_image(
    file: Optional[UploadFile] = File(None),
    image_url: Optional[str] = Form(None),
    db: Session = Depends(get_db)
):
    target_path = None
    if file:
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        filename = f"grade_{file.filename}"
        target_path = os.path.join(settings.UPLOAD_DIR, filename)
        with open(target_path, "wb") as buffer:
            buffer.write(file.file.read())
    elif image_url and image_url.startswith("/uploads/"):
        filename = os.path.basename(image_url)
        target_path = os.path.join(settings.UPLOAD_DIR, filename)
    else:
        target_path = "mock_sample.jpg"

    result = assess_product_quality_vision(target_path)
    return result

# 4. Spoilage and Unsold Risk Advisory
@router.post("/spoilage-risk")
def calculate_spoilage_risk(data: SpoilageRiskRequest, db: Session = Depends(get_db)):
    result = evaluate_spoilage_risk(
        harvest_date_str=data.harvest_date,
        shelf_life_days=data.shelf_life_days,
        current_stock=data.current_stock,
        daily_sales_rate=data.daily_sales_rate or 10.0
    )
    result["product_id"] = data.product_id
    return result

# 5. Geo-Aware Personalized Recommendations
@router.get("/recommendations")
def get_recommendations(
    lat: Optional[float] = Query(None),
    lng: Optional[float] = Query(None),
    limit: int = Query(6, le=20),
    db: Session = Depends(get_db)
):
    recommendations = generate_personalized_recommendations(
        db=db,
        consumer_lat=lat,
        consumer_lng=lng,
        limit=limit
    )
    return {"recommendations": recommendations}

# 6. Farm2Home Conversational Assistant
@router.post("/assistant", response_model=AssistantChatResponse)
def chat_with_assistant(
    data: AssistantChatRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    return process_assistant_query(query=data.message, current_user=current_user, db=db, language=data.language or "en", history=[message.dict() for message in (data.history or [])])
