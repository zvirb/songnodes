"""Regression tests proving no login succeeds without a configured user (SN-T02).

PR #578 (commit 6965d994) removed the pre-merge default admin fallback from
services/rest_api/routers/user_auth.py. This suite guards both unconfigured
environments and partial, malformed, or placeholder credential settings.
"""

import json
import sys
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

_REPO_ROOT = Path(__file__).resolve().parents[2]
_REST_API_DIR = str(_REPO_ROOT / "services" / "rest_api")
_SERVICES_DIR = str(_REPO_ROOT / "services")
if _REST_API_DIR not in sys.path:
    sys.path.append(_REST_API_DIR)
if _SERVICES_DIR not in sys.path:
    sys.path.append(_SERVICES_DIR)

from routers.user_auth import (
    COOKIE_NAME,
    hash_password,
    register,
    verify_user_credentials,
)


@pytest.fixture
def client():
    """Create isolated FastAPI test client with user_auth router registered."""
    test_app = FastAPI()
    register(test_app)
    return TestClient(test_app)


@pytest.fixture
def unconfigured_auth_env(monkeypatch):
    """Clear all auth user configuration while keeping Duo/JWT test settings valid."""
    for name in ("AUTH_USERS", "AUTH_USERNAME", "AUTH_PASSWORD", "AUTH_PASSWORD_HASH"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("JWT_SECRET_KEY", "jwt-test-signing-key-for-no-default-tests-123")
    monkeypatch.setenv("DUO_CLIENT_ID", "DIEXAMPLECLIENTID123")
    monkeypatch.setenv("DUO_CLIENT_SECRET", "supersecretsigningskeyfortestcases12345")
    monkeypatch.setenv("DUO_API_HOSTNAME", "api-test.duosecurity.com")
    monkeypatch.setenv("DISABLE_REDIS", "true")


@pytest.mark.parametrize(
    ("username", "password"),
    [
        ("admin", "admin"),
        ("admin", "password"),
        ("root", "root"),
        ("dj", "dj"),
        ("songnodes", "songnodes"),
        ("guest", "guest"),
    ],
)
def test_login_fails_without_configured_users(client, unconfigured_auth_env, username, password):
    assert verify_user_credentials(username, password) is False

    response = client.post(
        "/api/v1/auth/login",
        json={"username": username, "password": password},
    )
    assert response.status_code == 401
    assert COOKIE_NAME not in response.cookies


def test_partial_env_credentials_rejected(client, unconfigured_auth_env, monkeypatch):
    # Password/hash set without a configured username must never authorize empty/whitespace users.
    monkeypatch.setenv("AUTH_PASSWORD", "secret_pass")
    assert verify_user_credentials("", "secret_pass") is False
    assert verify_user_credentials("   ", "secret_pass") is False

    monkeypatch.setenv("AUTH_USERNAME", "   ")
    assert verify_user_credentials("   ", "secret_pass") is False
    resp_blank_user = client.post(
        "/api/v1/auth/login",
        json={"username": "   ", "password": "secret_pass"},
    )
    assert resp_blank_user.status_code == 401

    monkeypatch.delenv("AUTH_PASSWORD", raising=False)
    monkeypatch.setenv("AUTH_PASSWORD_HASH", hash_password("secret_pass"))
    assert verify_user_credentials("", "secret_pass") is False
    assert verify_user_credentials("admin", "secret_pass") is False

    # Username set without password or hash must never succeed.
    monkeypatch.setenv("AUTH_USERNAME", "admin")
    monkeypatch.delenv("AUTH_PASSWORD_HASH", raising=False)
    monkeypatch.setenv("AUTH_PASSWORD", "")
    assert verify_user_credentials("admin", "") is False
    assert verify_user_credentials("admin", "admin") is False
    resp_no_pass = client.post(
        "/api/v1/auth/login",
        json={"username": "admin", "password": "admin"},
    )
    assert resp_no_pass.status_code == 401


@pytest.mark.parametrize(
    "raw_auth_users",
    [
        "{}",
        "[]",
        '"admin"',
        "null",
        "{invalid",
        json.dumps({"admin": ""}),
        json.dumps({"admin": None}),
    ],
)
def test_empty_or_malformed_auth_users_rejected(client, unconfigured_auth_env, monkeypatch, raw_auth_users):
    monkeypatch.setenv("AUTH_USERS", raw_auth_users)
    assert verify_user_credentials("admin", "admin") is False

    response = client.post(
        "/api/v1/auth/login",
        json={"username": "admin", "password": "admin"},
    )
    assert response.status_code == 401
    assert COOKIE_NAME not in response.cookies


def test_placeholder_credentials_rejected(client, unconfigured_auth_env, monkeypatch):
    monkeypatch.setenv("AUTH_USERNAME", "CHANGE_ME_ADMIN")
    monkeypatch.setenv("AUTH_PASSWORD", "CHANGE_ME_PASSWORD")
    assert verify_user_credentials("CHANGE_ME_ADMIN", "CHANGE_ME_PASSWORD") is False
    resp_env = client.post(
        "/api/v1/auth/login",
        json={"username": "CHANGE_ME_ADMIN", "password": "CHANGE_ME_PASSWORD"},
    )
    assert resp_env.status_code == 401

    monkeypatch.setenv("AUTH_USERNAME", "admin")
    monkeypatch.setenv("AUTH_PASSWORD", "change_me_now")
    assert verify_user_credentials("admin", "change_me_now") is False

    monkeypatch.delenv("AUTH_USERNAME", raising=False)
    monkeypatch.delenv("AUTH_PASSWORD", raising=False)
    monkeypatch.setenv("AUTH_USERS", json.dumps({"admin": "CHANGE_ME"}))
    assert verify_user_credentials("admin", "CHANGE_ME") is False
    resp_json = client.post(
        "/api/v1/auth/login",
        json={"username": "admin", "password": "CHANGE_ME"},
    )
    assert resp_json.status_code == 401


def test_unauthenticated_me_and_callback_rejected(client, unconfigured_auth_env):
    me_resp = client.get("/api/v1/auth/me")
    assert me_resp.status_code == 401

    cb_resp = client.get("/api/v1/auth/duo/callback", params={"state": "fake", "code": "fake"})
    assert cb_resp.status_code == 400


def test_configured_user_succeeds_while_default_admin_still_rejected(client, unconfigured_auth_env, monkeypatch):
    monkeypatch.setenv("AUTH_USERNAME", "configured_dj")
    monkeypatch.setenv("AUTH_PASSWORD_HASH", hash_password("ValidPass#2026"))

    admin_resp = client.post(
        "/api/v1/auth/login",
        json={"username": "admin", "password": "admin"},
    )
    assert admin_resp.status_code == 401

    valid_resp = client.post(
        "/api/v1/auth/login",
        json={"username": "configured_dj", "password": "ValidPass#2026"},
    )
    assert valid_resp.status_code == 200
    assert "duo_auth_url" in valid_resp.json()
