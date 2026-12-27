from __future__ import annotations

import hashlib
import hmac
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "fitform.db"
SESSION_TTL_DAYS = 7


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    with _connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_salt TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                expires_at TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS profiles (
                user_id INTEGER PRIMARY KEY,
                height_in REAL NOT NULL,
                weight_lbs REAL NOT NULL,
                bra_band REAL NOT NULL,
                cup_size TEXT NOT NULL,
                body_type TEXT NOT NULL,
                usual_size_num REAL,
                category_group TEXT NOT NULL DEFAULT 'dress',
                unit_pref TEXT NOT NULL DEFAULT 'imperial',
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS prediction_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                item_id TEXT,
                item_name TEXT,
                category_group TEXT NOT NULL,
                selected_size_num REAL NOT NULL,
                selected_size_label TEXT NOT NULL,
                prob_small REAL NOT NULL,
                prob_fit REAL NOT NULL,
                prob_large REAL NOT NULL,
                risk_flag TEXT NOT NULL,
                headline TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_password(password: str, salt: Optional[str] = None) -> tuple[str, str]:
    salt_hex = salt or secrets.token_hex(16)
    dk = hashlib.scrypt(
        password.encode("utf-8"),
        salt=bytes.fromhex(salt_hex),
        n=2**14,
        r=8,
        p=1,
    )
    return salt_hex, dk.hex()


def verify_password(password: str, salt_hex: str, expected_hash_hex: str) -> bool:
    _, computed = hash_password(password, salt=salt_hex)
    return hmac.compare_digest(computed, expected_hash_hex)


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_user(name: str, email: str, password: str) -> dict[str, Any]:
    clean_email = email.strip().lower()
    clean_name = name.strip()
    salt_hex, pw_hash = hash_password(password)
    now = _now_iso()
    with _connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO users (name, email, password_salt, password_hash, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (clean_name, clean_email, salt_hex, pw_hash, now),
        )
        user_id = int(cur.lastrowid)
    return {"id": user_id, "name": clean_name, "email": clean_email, "created_at": now}


def authenticate_user(email: str, password: str) -> Optional[dict[str, Any]]:
    clean_email = email.strip().lower()
    with _connect() as conn:
        row = conn.execute(
            "SELECT id, name, email, password_salt, password_hash, created_at FROM users WHERE email = ?",
            (clean_email,),
        ).fetchone()
    if row is None:
        return None
    if not verify_password(password, row["password_salt"], row["password_hash"]):
        return None
    return {
        "id": int(row["id"]),
        "name": row["name"],
        "email": row["email"],
        "created_at": row["created_at"],
    }


def create_session(user_id: int) -> str:
    raw_token = secrets.token_urlsafe(32)
    token_hash = _hash_token(raw_token)
    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=SESSION_TTL_DAYS)
    with _connect() as conn:
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
            (token_hash, user_id, expires.isoformat(), now.isoformat()),
        )
    return raw_token


def get_user_by_token(raw_token: str) -> Optional[dict[str, Any]]:
    if not raw_token:
        return None
    token_hash = _hash_token(raw_token)
    now = datetime.now(timezone.utc)
    with _connect() as conn:
        row = conn.execute(
            """
            SELECT u.id, u.name, u.email, u.created_at, s.expires_at
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
            """,
            (token_hash,),
        ).fetchone()
        if row is None:
            return None
        if datetime.fromisoformat(row["expires_at"]) <= now:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
            return None
    return {
        "id": int(row["id"]),
        "name": row["name"],
        "email": row["email"],
        "created_at": row["created_at"],
    }


def delete_session(raw_token: str) -> None:
    if not raw_token:
        return
    token_hash = _hash_token(raw_token)
    with _connect() as conn:
        conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))


def get_profile(user_id: int) -> Optional[dict[str, Any]]:
    with _connect() as conn:
        row = conn.execute(
            """
            SELECT height_in, weight_lbs, bra_band, cup_size, body_type,
                   usual_size_num, category_group, unit_pref, updated_at
            FROM profiles WHERE user_id = ?
            """,
            (user_id,),
        ).fetchone()
    if row is None:
        return None
    return dict(row)


def upsert_profile(user_id: int, data: dict[str, Any]) -> dict[str, Any]:
    now = _now_iso()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO profiles (
                user_id, height_in, weight_lbs, bra_band, cup_size,
                body_type, usual_size_num, category_group, unit_pref, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                height_in = excluded.height_in,
                weight_lbs = excluded.weight_lbs,
                bra_band = excluded.bra_band,
                cup_size = excluded.cup_size,
                body_type = excluded.body_type,
                usual_size_num = excluded.usual_size_num,
                category_group = excluded.category_group,
                unit_pref = excluded.unit_pref,
                updated_at = excluded.updated_at
            """,
            (
                user_id,
                float(data["height_in"]),
                float(data["weight_lbs"]),
                float(data["bra_band"]),
                str(data["cup_size"]),
                str(data["body_type"]),
                float(data["usual_size_num"]) if data.get("usual_size_num") is not None else None,
                str(data.get("category_group", "dress")),
                str(data.get("unit_pref", "imperial")),
                now,
            ),
        )
    return {**data, "updated_at": now}


def list_history(user_id: int, limit: int = 12) -> list[dict[str, Any]]:
    with _connect() as conn:
        rows = conn.execute(
            """
            SELECT id, item_id, item_name, category_group, selected_size_num,
                   selected_size_label, prob_small, prob_fit, prob_large,
                   risk_flag, headline, created_at
            FROM prediction_history
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT ?
            """,
            (user_id, limit),
        ).fetchall()
    return [dict(r) for r in rows]


def add_history(user_id: int, data: dict[str, Any]) -> dict[str, Any]:
    now = _now_iso()
    with _connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO prediction_history (
                user_id, item_id, item_name, category_group, selected_size_num,
                selected_size_label, prob_small, prob_fit, prob_large,
                risk_flag, headline, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                data.get("item_id"),
                data.get("item_name"),
                str(data["category_group"]),
                float(data["selected_size_num"]),
                str(data["selected_size_label"]),
                float(data["prob_small"]),
                float(data["prob_fit"]),
                float(data["prob_large"]),
                str(data["risk_flag"]),
                str(data["headline"]),
                now,
            ),
        )
        entry_id = int(cur.lastrowid)
    return {"id": entry_id, **data, "created_at": now}


def delete_history(user_id: int, entry_id: int) -> bool:
    with _connect() as conn:
        cur = conn.execute(
            "DELETE FROM prediction_history WHERE id = ? AND user_id = ?",
            (entry_id, user_id),
        )
        return cur.rowcount > 0
