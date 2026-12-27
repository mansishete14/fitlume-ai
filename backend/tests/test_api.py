from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.main import app  # noqa: E402


client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert data["dataset_reviews"] > 200000


def test_items_catalog():
    r = client.get("/api/items")
    assert r.status_code == 200
    data = r.json()
    assert data["count"] >= 10
    first = data["items"][0]
    assert {"item_id", "name", "category_group", "reviews", "fit_rate"}.issubset(first.keys())


def test_model_stats():
    r = client.get("/api/model-stats")
    assert r.status_code == 200
    data = r.json()
    assert data["dataset"]["total_reviews"] > 200000
    assert len(data["models"]) >= 4


def test_predict_and_probabilities_sum_to_one():
    payload = {
        "height_in": 66,
        "weight_lbs": 135,
        "bra_band": 34,
        "cup_size": "C",
        "body_type": "hourglass",
        "age": 28,
        "usual_size_num": 12,
        "selected_size_num": 12,
        "category_group": "dress",
    }
    r = client.post("/api/predict", json=payload)
    assert r.status_code == 200
    data = r.json()
    p = data["probabilities"]
    total = p["too_small"] + p["fit"] + p["too_large"]
    assert abs(total - 1.0) < 0.01
    assert len(data["factors"]) >= 4


def test_small_vs_large_size_monotonic_direction():
    base = {
        "height_in": 65,
        "weight_lbs": 140,
        "bra_band": 34,
        "cup_size": "D",
        "body_type": "hourglass",
        "age": 30,
        "usual_size_num": 14,
        "category_group": "dress",
    }
    small_res = client.post("/api/predict", json={**base, "selected_size_num": 1}).json()
    large_res = client.post("/api/predict", json={**base, "selected_size_num": 28}).json()
    assert small_res["probabilities"]["too_small"] > large_res["probabilities"]["too_small"]
    assert large_res["probabilities"]["too_large"] > small_res["probabilities"]["too_large"]


def test_recommend_size():
    payload = {
        "height_in": 66,
        "weight_lbs": 135,
        "bra_band": 34,
        "cup_size": "C",
        "body_type": "hourglass",
        "age": 28,
        "usual_size_num": 12,
        "category_group": "dress",
    }
    r = client.post("/api/recommend-size", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert len(data["sizes"]) == 10
    assert sum(1 for s in data["sizes"] if s["is_best"]) == 1


def test_auth_profile_history_and_logout_flow():
    import uuid

    email = f"tester-{uuid.uuid4().hex[:8]}@fitform.local"
    # Signup
    su = client.post("/api/auth/signup", json={"name": "Mansi Test", "email": email, "password": "password123"})
    assert su.status_code == 201
    token = su.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Duplicate signup fails
    dup = client.post("/api/auth/signup", json={"name": "Mansi Test", "email": email, "password": "password123"})
    assert dup.status_code == 409

    # Me works
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["user"]["email"] == email

    # Save profile
    prof = {
        "height_in": 64,
        "weight_lbs": 128,
        "bra_band": 32,
        "cup_size": "C",
        "body_type": "petite",
        "usual_size_num": 8,
        "category_group": "dress",
        "unit_pref": "metric",
    }
    sp = client.put("/api/profile", json=prof, headers=headers)
    assert sp.status_code == 200
    assert sp.json()["profile"]["body_type"] == "petite"

    # Save & list history
    hist_payload = {
        "item_name": "Test Silk Dress",
        "category_group": "dress",
        "selected_size_num": 8,
        "selected_size_label": "S (4)",
        "prob_small": 0.14,
        "prob_fit": 0.78,
        "prob_large": 0.08,
        "risk_flag": "low",
        "headline": "Strong match",
    }
    sh = client.post("/api/history", json=hist_payload, headers=headers)
    assert sh.status_code == 201
    entry_id = sh.json()["item"]["id"]

    lh = client.get("/api/history", headers=headers)
    assert lh.status_code == 200
    assert lh.json()["count"] >= 1

    # Delete history entry
    dh = client.delete(f"/api/history/{entry_id}", headers=headers)
    assert dh.status_code == 200

    # Logout invalidates token
    lo = client.post("/api/auth/logout", headers=headers)
    assert lo.status_code == 200
    me_after = client.get("/api/auth/me", headers=headers)
    assert me_after.status_code == 401

    # Wrong password rejected
    bad_login = client.post("/api/auth/login", json={"email": email, "password": "wrong"})
    assert bad_login.status_code == 401

    # Valid login restores profile
    ok_login = client.post("/api/auth/login", json={"email": email, "password": "password123"})
    assert ok_login.status_code == 200
    assert ok_login.json()["profile"]["height_in"] == 64.0


def test_brand_compare():
    payload = {
        "height_in": 66,
        "weight_lbs": 135,
        "bra_band": 34,
        "cup_size": "C",
        "body_type": "hourglass",
        "age": 28,
        "usual_size_num": 12,
        "category_group": "dress",
    }
    r = client.post("/api/brand-compare", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert len(data["brands"]) >= 8
    by_id = {b["id"]: b for b in data["brands"]}
    # Zara (European slim) should recommend >= Westside (generous fit)
    assert by_id["zara"]["size_index"] >= by_id["westside"]["size_index"]

