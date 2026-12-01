"""Isolated databases. Set TEST_DATABASE_URL for real PostgreSQL verification."""
import os
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ["FRONTEND_ADDITIONAL_ORIGIN"] = "https://secondary.example.test"
from app.database import Base, get_db
from app.main import app
from fastapi.testclient import TestClient


@pytest.fixture
def session_factory(tmp_path):
    url = os.getenv("TEST_DATABASE_URL", f"sqlite:///{tmp_path / 'shares.db'}")
    options = {"connect_args": {"check_same_thread": False}} if url.startswith("sqlite") else {}
    engine = create_engine(url, **options)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)
    yield factory
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def client(session_factory):
    def override_db():
        with session_factory() as db:
            yield db
    app.dependency_overrides[get_db] = override_db
    # Avoid lifespan creating tables on the application's default engine.
    yield TestClient(app)
    app.dependency_overrides.clear()
