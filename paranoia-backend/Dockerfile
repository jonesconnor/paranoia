FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1\
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY requirements.txt ./

RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --create-home appuser \
    && chown appuser:appuser /app

COPY app ./app

USER appuser

EXPOSE 8000

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
