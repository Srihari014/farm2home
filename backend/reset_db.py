"""
Database Reset & Seeding Utility for Farm2Home.
Drops all existing tables and re-seeds clean production-grade schema and test data.
Run with: python reset_db.py
"""

import logging
import sqlalchemy as sa
from app.database.connection import engine, Base
from app.database.seed import seed_database
import app.database.models  # Register all models

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("farm2home.reset_db")

def reset_and_seed():
    logger.info("Dropping all existing database tables cleanly...")
    with engine.connect() as conn:
        conn.execute(sa.text("SET FOREIGN_KEY_CHECKS = 0;"))
        inspector = sa.inspect(engine)
        existing_tables = inspector.get_table_names()
        for table in existing_tables:
            conn.execute(sa.text(f"DROP TABLE IF EXISTS `{table}` CASCADE;"))
            logger.info(f"Dropped table: {table}")
        conn.execute(sa.text("SET FOREIGN_KEY_CHECKS = 1;"))
        conn.commit()

    logger.info("Creating all tables according to SQLAlchemy models...")
    Base.metadata.create_all(bind=engine)
    logger.info("All tables created successfully.")

    logger.info("Seeding initial data (Admin, Farmers, Consumers, Categories, Products, Reviews)...")
    seed_database()
    logger.info("Database reset and seeding successfully completed!")

if __name__ == "__main__":
    reset_and_seed()
