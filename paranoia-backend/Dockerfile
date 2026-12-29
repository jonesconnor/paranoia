FROM cgr.dev/chainguard/python:latest-dev@sha256:b00f13b4fa2adacf63ae845c9189b0d124577fb3e00fc90cbe0190bb6bd9f5c3 AS builder

USER root
WORKDIR /build
# Keep build tools and the builder's SQLite-linked Python out of the final image.
RUN apk upgrade --no-cache \
    && apk add --no-cache build-base linux-headers 'openssl-4.0-dev>=4.0.4-r0' libffi-dev \
        zlib-dev bzip2-dev xz-dev mpdecimal-dev pkgconf curl

# Match the release and source checksum published by docker-library/python.
ENV PYTHON_VERSION=3.15.3
RUN curl -fsSLo python.tar.xz "https://www.python.org/ftp/python/$PYTHON_VERSION/Python-$PYTHON_VERSION.tar.xz" \
    && echo "56662f9aa410e0477977b21dcda5f81884e5e0083c915e7259d2f4ccde4fb1a8  python.tar.xz" | sha256sum -c - \
    && python -m tarfile -e python.tar.xz . \
    && cd "Python-$PYTHON_VERSION" \
    && echo '*disabled*' >> Modules/Setup.local \
    && echo '_sqlite3' >> Modules/Setup.local \
    && ./configure --prefix=/opt/python --without-ensurepip --disable-test-modules \
    && make -j2 \
    && make install

COPY requirements.txt ./
RUN /opt/python/bin/python3 -m venv --without-pip /venv \
    && python -m pip --python /venv install --no-cache-dir --only-binary=:all: --require-hashes -r requirements.txt

# Preserve the signed distribution packages and APK inventory for Grype.
RUN mkdir -p /runtime/etc/apk \
    && cp -R /etc/apk/keys /etc/apk/repositories /runtime/etc/apk/ \
    && apk --root /runtime --initdb --no-cache add wolfi-baselayout ca-certificates-bundle \
        'glibc-2.44>=2.44-r38' libgcc libffi libbz2-1 zlib xz mpdecimal 'openssl-4.0-libssl>=4.0.4-r0' \
    && test -s /runtime/lib/apk/db/installed \
    && ! grep -q '^P:sqlite-libs$' /runtime/lib/apk/db/installed

FROM scratch
COPY --from=builder /runtime/ /
COPY --from=builder /opt/python /opt/python
COPY --from=builder /venv /venv

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    HOST=0.0.0.0 \
    PATH=/venv/bin:/opt/python/bin:/usr/bin:/bin
WORKDIR /app
COPY app ./app
USER 65532:65532

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD ["/venv/bin/python", "-c", "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.getenv('PORT', '8000') + '/', timeout=2)"]

ENTRYPOINT ["/venv/bin/python"]
CMD ["-m", "app"]
