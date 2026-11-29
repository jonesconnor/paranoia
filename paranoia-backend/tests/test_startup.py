"""The shell-free container must honor the deployment's port and privacy settings."""
import runpy
from unittest.mock import patch

import pytest


@pytest.mark.parametrize("port, expected", [(None, 8000), ("9123", 9123)])
@pytest.mark.parametrize("host", [None, "0.0.0.0"])
def test_container_startup(monkeypatch, port, expected, host):
    if host is None:
        monkeypatch.delenv("HOST", raising=False)
    else:
        monkeypatch.setenv("HOST", host)
    if port is None:
        monkeypatch.delenv("PORT", raising=False)
    else:
        monkeypatch.setenv("PORT", port)
    with patch("uvicorn.run") as run:
        runpy.run_module("app", run_name="__main__")
    run.assert_called_once_with(
        "app.main:app", host=host or "127.0.0.1", port=expected, access_log=False
    )


def test_invalid_port_fails_before_starting(monkeypatch):
    monkeypatch.setenv("PORT", "invalid")
    with patch("uvicorn.run") as run, pytest.raises(ValueError):
        runpy.run_module("app", run_name="__main__")
    run.assert_not_called()
