from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
import sqlite3
from typing import Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import brands, db
from .predictor import SizePredictorService
from .schemas import (
    HistorySavePayload,
    LoginRequest,
    PredictionRequest,
    PredictionResponse,
    ProfilePayload,
    RecommendRequest,
    RecommendResponse,
    SignupRequest,
)

service: Optional[SizePredictorService] = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global service
    db.init_db()
    service = SizePredictorService()
    yield


app = FastAPI(
    title="FitLume AI — Smart Clothing Size Predictor API",
    description="Real LightGBM fit classification API powering fitlume.ai, trained on 275K+ RentTheRunway & ModCloth reviews.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _get_service() -> SizePredictorService:
    global service
    if service is None:
        service = SizePredictorService()
    return service


@app.get("/health")
def health():
    svc = _get_service()
    return {
        "status": "ok",
        "model_loaded": True,
        "dataset_reviews": svc.metrics["dataset"]["total_reviews"],
    }


@app.get("/api/items")
def list_items(category: Optional[str] = Query(None)):
    svc = _get_service()
    items = svc.catalog
    if category and category.lower() != "all":
        items = [i for i in items if i["category_group"] == category.lower()]
    return {"items": items, "count": len(items)}


@app.get("/api/model-stats")
def model_stats():
    svc = _get_service()
    return svc.metrics


@app.post("/api/predict", response_model=PredictionResponse)
def predict_fit(req: PredictionRequest):
    try:
        svc = _get_service()
        return svc.predict(req.model_dump())
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Prediction error: {exc}") from exc


@app.post("/api/recommend-size", response_model=RecommendResponse)
def recommend_size(req: RecommendRequest):
    try:
        svc = _get_service()
        return svc.recommend(req.model_dump())
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Recommendation error: {exc}") from exc


def _extract_bearer(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return None


def require_user(authorization: Optional[str] = Header(None)) -> dict:
    db.init_db()
    token = _extract_bearer(authorization)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")
    user = db.get_user_by_token(token)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session.")
    return user


@app.post("/api/auth/signup", status_code=status.HTTP_201_CREATED)
def auth_signup(req: SignupRequest):
    db.init_db()
    if "@" not in req.email or "." not in req.email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    try:
        user = db.create_user(req.name, req.email, req.password)
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    token = db.create_session(user["id"])
    return {"token": token, "user": user, "profile": None}


@app.post("/api/auth/login")
def auth_login(req: LoginRequest):
    db.init_db()
    user = db.authenticate_user(req.email, req.password)
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token = db.create_session(user["id"])
    profile = db.get_profile(user["id"])
    return {"token": token, "user": user, "profile": profile}


@app.post("/api/auth/logout")
def auth_logout(authorization: Optional[str] = Header(None)):
    db.init_db()
    token = _extract_bearer(authorization)
    if token:
        db.delete_session(token)
    return {"status": "logged_out"}


@app.get("/api/auth/me")
def auth_me(user: dict = Depends(require_user)):
    profile = db.get_profile(user["id"])
    history = db.list_history(user["id"], limit=12)
    return {"user": user, "profile": profile, "history_count": len(history)}


@app.put("/api/profile")
def save_profile(req: ProfilePayload, user: dict = Depends(require_user)):
    saved = db.upsert_profile(user["id"], req.model_dump())
    return {"profile": saved}


@app.get("/api/history")
def get_history(user: dict = Depends(require_user)):
    items = db.list_history(user["id"], limit=20)
    return {"items": items, "count": len(items)}


@app.post("/api/history", status_code=status.HTTP_201_CREATED)
def save_history(req: HistorySavePayload, user: dict = Depends(require_user)):
    entry = db.add_history(user["id"], req.model_dump())
    return {"item": entry}


@app.delete("/api/history/{entry_id}")
def remove_history(entry_id: int, user: dict = Depends(require_user)):
    deleted = db.delete_history(user["id"], entry_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Saved prediction not found.")
    return {"deleted": True, "id": entry_id}


@app.post("/api/brand-compare")
def brand_compare(req: RecommendRequest):
    svc = _get_service()
    rec = svc.recommend(req.model_dump())
    cup_rank = svc._cup_rank(req.cup_size)
    return brands.compare_brands_for_user(
        anchor_size_num=rec["expected_size_num"],
        body_type=req.body_type,
        cup_rank=cup_rank,
        category_group=req.category_group,
    )


# Serve compiled React SPA in production (single-service Render deployment)
_DIST_DIR = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if _DIST_DIR.exists():
    _assets = _DIST_DIR / "assets"
    if _assets.exists():
        app.mount("/assets", StaticFiles(directory=_assets), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path in {"health", "docs", "openapi.json", "redoc"}:
            raise HTTPException(status_code=404, detail="Not found")
        candidate = (_DIST_DIR / full_path).resolve()
        if full_path and candidate.is_file() and _DIST_DIR.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(_DIST_DIR / "index.html")



