"""
Database configuration and utility functions for the ParaNoia application backend.

This module sets up the SQLAlchemy engine, session, and base class for the ORM models.
It also provides a dependency function for obtaining a database session in FastAPI routes.

Attributes:
    engine: The SQLAlchemy engine connected to the database.
    SESSION_LOCAL: The SQLAlchemy session factory.
    Base: The declarative base class for ORM models.

Functions:
    get_db(): Dependency function for obtaining a database session.

Note:
    Table creation is handled in main.py via Base.metadata.create_all to avoid
    circular imports between this module and the models module.
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from .config import DATABASE_URL

# Accept existing deployment URLs while using the maintained psycopg 3 driver.
database_url = DATABASE_URL.replace("postgres://", "postgresql://", 1)
if database_url.startswith("postgresql://"):
    database_url = database_url.replace("postgresql://", "postgresql+psycopg://", 1)
engine = create_engine(database_url, pool_pre_ping=True)
SESSION_LOCAL = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    """
    Dependency function for obtaining a database session.

    This function provides a SQLAlchemy database session to FastAPI routes.
    Yields a database session and ensures that the session closes after the request is completed.

    Yields:
        db (Session): A SQLAlchemy database session.
    """
    db = SESSION_LOCAL()
    try:
        yield db
    finally:
        db.close()
