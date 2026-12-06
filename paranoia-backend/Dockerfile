# Both stages use the same Python 3.15.2 release. Dependabot reviews digest updates.
FROM cgr.dev/chainguard/python:latest-dev@sha256:b00f13b4fa2adacf63ae845c9189b0d124577fb3e00fc90cbe0190bb6bd9f5c3 AS builder

USER root
ENV PIP_NO_CACHE_DIR=1
WORKDIR /build
COPY requirements.txt ./
RUN python -m venv /venv \
    && /venv/bin/pip install --only-binary=:all: --require-hashes -r requirements.txt \
    && /venv/bin/pip uninstall --yes pip

FROM cgr.dev/chainguard/python:latest@sha256:a60f60d6c19d4a9244ad739fbab8927df8f885a7779bfb160f842d7970a7a334

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    HOST=0.0.0.0 \
    PATH=/venv/bin:$PATH
WORKDIR /app
COPY --from=builder /venv /venv
COPY app ./app
USER 65532:65532

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD ["/venv/bin/python", "-c", "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.getenv('PORT', '8000') + '/', timeout=2)"]

ENTRYPOINT ["/venv/bin/python"]
CMD ["-m", "app"]
