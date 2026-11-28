import os
import logging
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.database.seed import seed_database
from app.routers import (
    auth, admin, seller, products, categories,
    locations, orders, payments, reviews, notifications, ai, subscriptions, complaints
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("farm2home.main")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure tables and seed data exist
    logger.info("Initializing Farm2Home database & baseline seeds...")
    try:
        seed_database()
        logger.info("Farm2Home startup initialization complete.")
    except Exception as e:
        logger.error(f"Startup initialization error: {e}")
    yield
    # Shutdown
    logger.info("Shutting down Farm2Home API service.")

app = FastAPI(
    title="Farm2Home API",
    description="AI-Powered Farmer-to-Consumer Digital Marketplace REST API",
    version="1.0.0",
    lifespan=lifespan
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows requests from Vite frontend on any port/host
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static Uploads directory for produce photographs
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Healthcheck
@app.get("/api/v1/health", tags=["System Health"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "currency": settings.DEFAULT_CURRENCY,
        "timezone": settings.TIME_ZONE,
        "database": "connected"
    }

# Register Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(admin.router, prefix=settings.API_V1_STR)
app.include_router(seller.router, prefix=settings.API_V1_STR)
app.include_router(products.router, prefix=settings.API_V1_STR)
app.include_router(categories.router, prefix=settings.API_V1_STR)
app.include_router(locations.router, prefix=settings.API_V1_STR)
app.include_router(orders.router, prefix=settings.API_V1_STR)
app.include_router(complaints.router, prefix=settings.API_V1_STR)
app.include_router(payments.router, prefix=settings.API_V1_STR)
app.include_router(reviews.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(subscriptions.router, prefix=settings.API_V1_STR)
app.include_router(ai.router, prefix=settings.API_V1_STR)

# Serve the built React application from the same origin as the API.
FRONTEND_DIR = (Path(__file__).resolve().parents[1] / "static").resolve()

@app.get("/", include_in_schema=False)
@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str = ""):
    index_file = FRONTEND_DIR / "index.html"
    if not index_file.is_file():
        raise HTTPException(status_code=404, detail="Not Found")
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not Found")
    requested_file = (FRONTEND_DIR / full_path).resolve()
    if requested_file.is_relative_to(FRONTEND_DIR) and requested_file.is_file():
        return FileResponse(requested_file)
    return FileResponse(index_file)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
