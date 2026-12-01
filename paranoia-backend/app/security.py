"""Bounded bodies, origin checks, and private responses at the ASGI boundary."""
from fastapi.responses import JSONResponse
from starlette.datastructures import Headers, MutableHeaders
from .config import FRONTEND_ALLOWED_ORIGINS


class SecurityMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        async def private_send(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["Cache-Control"] = "no-store"
                headers["Referrer-Policy"] = "no-referrer"
                headers["X-Content-Type-Options"] = "nosniff"
                headers["X-Robots-Tag"] = "noindex, nofollow, noarchive"
            await send(message)

        origin = Headers(scope=scope).get("origin")
        if scope["method"] == "POST" and origin and origin not in FRONTEND_ALLOWED_ORIGINS:
            return await JSONResponse({"message": "Origin not allowed."}, status_code=403)(scope, receive, private_send)

        # Count actual bytes, including chunked requests without Content-Length.
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > 8192:
                return await JSONResponse({"message": "Request too large."}, status_code=413)(scope, receive, private_send)
            body.extend(chunk)
            if not message.get("more_body", False):
                break
        delivered = False

        async def replay():
            nonlocal delivered
            if not delivered:
                delivered = True
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        await self.app(scope, replay, private_send)
