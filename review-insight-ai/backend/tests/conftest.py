import os

os.environ.setdefault("SECRET_KEY", "test-secret-key-test-secret-key-0000")
os.environ.setdefault("COOKIE_SECURE", "false")
os.environ.setdefault("DATABASE_URL", "postgresql+psycopg2://ria:ria@localhost:5432/ria_test")

import pytest
from fastapi.testclient import TestClient

from app import auth
from app.db import Base, engine
from app.main import app


@pytest.fixture(autouse=True)
def fresh():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    auth.login_limit.hits.clear()
    auth.signup_limit.hits.clear()


@pytest.fixture
def make():
    def f(email, company=None, pw="password-1234"):
        c = TestClient(app)
        if company:
            r = c.post("/api/auth/signup", json={"company": company, "name": "담당", "email": email, "password": pw})
        else:
            r = c.post("/api/auth/login", json={"email": email, "password": pw})
        assert r.status_code == 200, r.text
        return c
    return f
