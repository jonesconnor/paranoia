"""Security properties of the v2 handoff protocol, including racing consumers."""
import base64
import hashlib
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier

import pytest
from sqlalchemy import select
from app.models import PasswordShare


def payload(**overrides):
    return {"version": 2, "iv": base64.b64encode(bytes(12)).decode(),
            "ciphertext": base64.b64encode(bytes(48)).decode(), "expires_in": 3600, **overrides}


def create(client, **overrides):
    response = client.post("/v2/shares", json=payload(**overrides))
    assert response.status_code == 201
    return response.json()["id"]


def test_roundtrip_and_replay(client, session_factory):
    token = create(client)
    assert len(token) == 43
    with session_factory() as db:
        row = db.scalar(select(PasswordShare))
        assert row.token_hash == hashlib.sha256(token.encode()).hexdigest()
        assert row.token_hash != token
    response = client.post(f"/v2/shares/{token}/consume")
    assert response.status_code == 200
    assert response.json() == {k: v for k, v in payload().items() if k != "expires_in"}
    assert client.post(f"/v2/shares/{token}/consume").status_code == 404
    with session_factory() as db:
        assert db.scalar(select(PasswordShare)) is None


def test_get_and_head_do_not_consume(client):
    token = create(client)
    assert client.get(f"/v2/shares/{token}/consume").status_code == 405
    assert client.head(f"/v2/shares/{token}/consume").status_code == 405
    assert client.post(f"/v2/shares/{token}/consume").status_code == 200


def test_expiry_is_enforced_even_without_cleanup(client, session_factory):
    token = create(client)
    with session_factory() as db:
        row = db.scalar(select(PasswordShare))
        row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        db.commit()
    expired = client.post(f"/v2/shares/{token}/consume")
    missing = client.post(f"/v2/shares/{'A' * 43}/consume")
    assert expired.status_code == 404
    assert expired.json() == missing.json()


@pytest.mark.parametrize("expires_in", [900, 3600, 86400])
def test_allowed_expiry(client, expires_in):
    before = datetime.now(timezone.utc)
    response = client.post("/v2/shares", json=payload(expires_in=expires_in))
    assert response.status_code == 201
    delta = datetime.fromisoformat(response.json()["expires_at"]) - before
    assert expires_in <= delta.total_seconds() < expires_in + 5


@pytest.mark.parametrize("invalid", [
    {"version": 1}, {"version": "2"}, {"expires_in": True}, {"expires_in": 0},
    {"expires_in": 999999}, {"expires_in": "3600"}, {"iv": "!" * 16},
    {"ciphertext": ""}, {"ciphertext": base64.b64encode(bytes(4113)).decode()},
    {"ciphertext": base64.b64encode(bytes(16)).decode()}, {"key": "never-send-this"},
])
def test_rejects_invalid_payload_without_echoing_input(client, invalid):
    response = client.post("/v2/shares", json=payload(**invalid))
    assert response.status_code == 422
    assert response.json() == {"message": "Invalid encrypted password or expiry."}


def test_malformed_json_does_not_echo_sensitive_input(client):
    response = client.post("/v2/shares", content='{"plaintext-password":', headers={"Content-Type": "application/json"})
    assert response.status_code == 422
    assert "plaintext-password" not in response.text


def test_body_limit_handles_streams(client):
    def chunks():
        yield b"x" * 5000
        yield b"x" * 5000
    assert client.post("/v2/shares", content=chunks()).status_code == 413


def test_cross_origin_cannot_consume(client):
    token = create(client)
    response = client.post(f"/v2/shares/{token}/consume", headers={"Origin": "https://untrusted.example"})
    assert response.status_code == 403
    assert client.post(f"/v2/shares/{token}/consume").status_code == 200


def test_private_headers_on_success_and_error(client):
    for response in [client.post("/v2/shares", json=payload()), client.post("/v2/shares", json={}), client.get("/missing")]:
        assert response.headers["cache-control"] == "no-store"
        assert response.headers["referrer-policy"] == "no-referrer"
        assert response.headers["x-content-type-options"] == "nosniff"


def test_only_one_racing_consumer_wins(client):
    token = create(client)
    barrier = Barrier(8)
    def consume(_):
        barrier.wait()
        return client.post(f"/v2/shares/{token}/consume").status_code
    with ThreadPoolExecutor(max_workers=8) as pool:
        statuses = list(pool.map(consume, range(8)))
    assert statuses.count(200) == 1
    assert statuses.count(404) == 7


def test_legacy_is_retired_without_consuming(client):
    assert client.get("/getsecret/old-id").status_code == 410
    assert client.post("/generateuuid", json={"secret": "old-format"}).status_code == 410


def test_cleanup_removes_expired_and_retired_data_but_keeps_active(client, session_factory, monkeypatch, capsys):
    from app import cleanup
    from app.models import Secret
    active = create(client)
    expired = create(client)
    with session_factory() as db:
        row = db.get(PasswordShare, hashlib.sha256(expired.encode()).hexdigest())
        row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        db.add(Secret(secret="retired-ciphertext", uuid="retired-link"))
        db.commit()
    monkeypatch.setattr(cleanup, "SESSION_LOCAL", session_factory)
    cleanup.main()
    with session_factory() as db:
        assert db.get(PasswordShare, hashlib.sha256(expired.encode()).hexdigest()) is None
        assert db.scalar(select(Secret)) is None
    assert client.post(f"/v2/shares/{active}/consume").status_code == 200
    output = capsys.readouterr().out
    assert active not in output and expired not in output


def test_health_endpoint_contract(client):
    assert client.get("/").json() == {"status": "ok", "version": 2}


def test_malformed_token_does_not_consume_an_active_handoff(client):
    token = create(client)
    assert client.post("/v2/shares/not-a-valid-token/consume").status_code == 404
    assert client.post(f"/v2/shares/{token}/consume").status_code == 200


def test_allowed_origins_receive_cors_headers_on_errors_and_preflight(client):
    from app.config import FRONTEND_BASE_URL

    for origin in (FRONTEND_BASE_URL, "https://secondary.example.test"):
        response = client.post("/v2/shares", json={}, headers={"Origin": origin})
        assert response.status_code == 422
        assert response.headers["access-control-allow-origin"] == origin
        preflight = client.options("/v2/shares", headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        })
        assert preflight.status_code == 200
        assert preflight.headers["access-control-allow-origin"] == origin
