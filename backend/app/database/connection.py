import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

logger = logging.getLogger("farm2home.database")
logging.basicConfig(level=logging.INFO)

Base = declarative_base()

def get_engine():
    """
    Connects to MySQL or PostgreSQL when configured and keeps the SQLite fallback
    for local zero-config development.
    """
    db_url = settings.DATABASE_URL

    if db_url.startswith("postgres://"):
        db_url = "postgresql://" + db_url[len("postgres://"):]

    try:
        if db_url.startswith(("mysql", "postgresql")):
            engine = create_engine(
                db_url,
                pool_pre_ping=True,
                pool_recycle=3600,
                connect_args={"connect_timeout": 3}
            )
            with engine.connect():
                logger.info("Connected to configured persistent database.")
                return engine
    except Exception as e:
        logger.warning(f"Persistent database connection failed ({e}). Falling back to local SQLite engine ({settings.SQLITE_FALLBACK_URL}).")
    
    # SQLite Fallback
    fallback_engine = create_engine(
        settings.SQLITE_FALLBACK_URL,
        connect_args={"check_same_thread": False}
    )
    logger.info("Operating with SQLite database engine for local environment.")
    return fallback_engine

engine = get_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
