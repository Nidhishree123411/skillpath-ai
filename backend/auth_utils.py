
"""JWT helpers and route decorators."""

import os
import re
import datetime
from functools import wraps

import jwt
from flask import request, jsonify, g

from database import execute

SECRET = os.environ.get(
    "SECRET_KEY",
    "skillpath-ai-dev-secret-key-change-in-production-32b"
)


def make_token(uid, role="user"):
    payload = {
        "sub": str(uid),
        "role": role,
        "exp": datetime.datetime.now(datetime.timezone.utc)
        + datetime.timedelta(hours=12)
    }

    return jwt.encode(payload, SECRET, algorithm="HS256")


def _decode():
    header = request.headers.get("Authorization", "")

    if not header.startswith("Bearer "):
        return None

    try:
        return jwt.decode(
            header[7:],
            SECRET,
            algorithms=["HS256"]
        )
    except jwt.PyJWTError:
        return None


def login_required(fn):
    @wraps(fn)
    def wrapper(*a, **kw):
        data = _decode()

        if not data or data.get("role") != "user":
            return jsonify(
                error="Please log in to continue"
            ), 401

        g.uid = int(data["sub"])

        # Record the student's latest authenticated activity.
        execute(
            """
            UPDATE users
            SET last_active_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            (g.uid,)
        )

        return fn(*a, **kw)

    return wrapper


def admin_required(fn):
    @wraps(fn)
    def wrapper(*a, **kw):
        data = _decode()

        if not data or data.get("role") != "admin":
            return jsonify(
                error="Admin access required"
            ), 401

        g.admin_id = int(data["sub"])

        return fn(*a, **kw)

    return wrapper


def password_error(p):
    if len(p or "") < 8:
        return "Password must be at least 8 characters"

    if (
        not re.search(r"[A-Z]", p)
        or not re.search(r"[a-z]", p)
        or not re.search(r"\d", p)
    ):
        return (
            "Password needs an uppercase letter, "
            "a lowercase letter and a number"
        )

    return None
