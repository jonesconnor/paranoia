"""Configuration settings for the paranoia application backend."""

import os


DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost/paranoialocal")
FRONTEND_BASE_URL = os.getenv("FRONTEND_BASE_URL", "http://localhost:3000")
FRONTEND_ADDITIONAL_ORIGIN = os.getenv("FRONTEND_ADDITIONAL_ORIGIN", "").strip()
FRONTEND_ALLOWED_ORIGINS = (FRONTEND_BASE_URL,)
if FRONTEND_ADDITIONAL_ORIGIN and FRONTEND_ADDITIONAL_ORIGIN not in (FRONTEND_BASE_URL, "*"):
    FRONTEND_ALLOWED_ORIGINS += (FRONTEND_ADDITIONAL_ORIGIN,)
