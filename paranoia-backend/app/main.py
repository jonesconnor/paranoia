"""Ciphertext-only password handoff API. Keys never enter this service."""
import base64
import hashlib
import re
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import delete
from sqlalchemy.orm import Session

from .config import FRONTEND_ALLOWED_ORIGINS
from .database import Base, engine, get_db
from .models import PasswordShare
from .security import SecurityMiddleware


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Additive v2 table; does not alter or reinterpret legacy ciphertext.
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None)
app.add_middleware(SecurityMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ALLOWED_ORIGINS,
    allow_methods=["POST"],
    allow_headers=["Content-Type"],
)


class ShareInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    version: Literal[2]
    iv: str = Field(min_length=16, max_length=16)
    ciphertext: str = Field(min_length=24, max_length=5484)
    expires_in: Literal[900, 3600, 86400] = 3600

    @field_validator("iv", "ciphertext")
    @classmethod
    def validate_encoding(cls, value, info):
        try:
            raw = base64.b64decode(value, validate=True)
        except (ValueError, TypeError) as exc:
            raise ValueError("Invalid base64") from exc
        expected = len(raw) == 12 if info.field_name == "iv" else 17 <= len(raw) <= 4112
        if not expected or base64.b64encode(raw).decode() != value:
            raise ValueError("Invalid encrypted payload length or encoding")
        return value


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, __: RequestValidationError):
    # FastAPI's default errors echo request input. Never echo secret material.
    return JSONResponse(status_code=422, content={"message": "Invalid encrypted password or expiry."})


@app.get("/")
def health():
    return {"status": "ok", "version": 2}


@app.post("/v2/shares", status_code=201)
def create_share(payload: ShareInput, db: Session = Depends(get_db)):
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=payload.expires_in)
    db.add(PasswordShare(
        token_hash=hashlib.sha256(token.encode()).hexdigest(),
        iv=payload.iv,
        ciphertext=payload.ciphertext,
        expires_at=expires_at,
    ))
    db.commit()
    return {"id": token, "expires_at": expires_at.isoformat()}


@app.post("/v2/shares/{token}/consume")
def consume_share(token: str, db: Session = Depends(get_db)):
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
        return unavailable()
    # The single DELETE ... RETURNING is the claim. Commit before returning
    # ciphertext; concurrent requests cannot both return the same row.
    row = db.execute(
        delete(PasswordShare)
        .where(
            PasswordShare.token_hash == hashlib.sha256(token.encode()).hexdigest(),
            PasswordShare.expires_at > datetime.now(timezone.utc),
        )
        .returning(PasswordShare.iv, PasswordShare.ciphertext)
    ).mappings().first()
    db.commit()
    if row is None:
        return unavailable()
    return {"version": 2, "iv": row["iv"], "ciphertext": row["ciphertext"]}


def unavailable():
    return JSONResponse(status_code=404, content={"message": "This link has expired, was already opened, or is invalid. Ask the sender for a new link."})


@app.post("/generateuuid")
@app.get("/getsecret/{token}")
def legacy_retired(token: str = ""):
    return JSONResponse(status_code=410, content={"message": "This older link format has been retired. Ask the sender to create a new link."})
