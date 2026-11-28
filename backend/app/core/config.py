from pydantic_settings import BaseSettings
from typing import Optional
import os

class Settings(BaseSettings):
    PROJECT_NAME: str = "Farm2Home – AI-Powered Farmer-to-Consumer Marketplace"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "dev-only-change-this-secret")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day

    # Database: Default to MySQL 8; automatically falls back to SQLite if MySQL is unavailable
    DATABASE_URL: str = os.getenv("DATABASE_URL", "mysql+pymysql://root:password@localhost:3306/farm2home")
    SQLITE_FALLBACK_URL: str = os.getenv("SQLITE_FALLBACK_URL", "sqlite:///./farm2home.db")

    # Localization
    TIME_ZONE: str = "Asia/Kolkata"
    DEFAULT_CURRENCY: str = "INR"

    # Payment Gateway (Razorpay test mode)
    RAZORPAY_KEY_ID: str = os.getenv("RAZORPAY_KEY_ID", "rzp_test_farm2home_mock")
    RAZORPAY_KEY_SECRET: str = os.getenv("RAZORPAY_KEY_SECRET", "mock_razorpay_secret_key_12345")
    USE_MOCK_PAYMENT: bool = os.getenv("USE_MOCK_PAYMENT", "true").lower() in ("true", "1", "yes")

    # Storage
    UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "uploads"))

    # Initial Admin Seed
    ADMIN_DEFAULT_EMAIL: str = os.getenv("ADMIN_DEFAULT_EMAIL", "admin@farm2home.in")
    ADMIN_DEFAULT_PASSWORD: str = os.getenv("ADMIN_DEFAULT_PASSWORD", "Admin@12345")
    DEMO_SELLER_PASSWORD: str = os.getenv("DEMO_SELLER_PASSWORD", "Farmer@123")
    DEMO_CONSUMER_PASSWORD: str = os.getenv("DEMO_CONSUMER_PASSWORD", "Consumer@123")
    ADMIN_DEFAULT_NAME: str = "Farm2Home Platform Administrator"

    # Generative AI (Google Gemini LLM)
    GEMINI_API_KEY: Optional[str] = os.getenv("GEMINI_API_KEY", None)
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

    class Config:
        env_file = ".env"
        extra = "allow"

settings = Settings()
