# FitLume AI (`fitlume.ai`) — Smart Clothing Size Predictor

Full-stack interactive ML web app trained on the **real UCSD RentTheRunway + ModCloth fit dataset** (**275,334 fit reviews**, **153,529 unique customers**, **7,228 clothing items**) to predict whether a garment will be **`Too Small`**, **`Fit`**, or **`Too Large`** before you order.

## Live Demo
- **Website (Render):** https://fitlume-ai.onrender.com
- **API Docs (Swagger UI):** https://fitlume-ai.onrender.com/docs
- **Health Check:** https://fitlume-ai.onrender.com/health

> *Note: Hosted on Render's free tier — the first request after inactivity may take ~30–50 seconds to wake up. Local SQLite demo accounts may reset across redeploys.*

## Highlights
- **Real ML Pipeline (`ml/`):**
  - Unified preprocessing across ModCloth & RentTheRunway (height/weight/bust/bra/cup/category normalization).
  - Strict **`GroupShuffleSplit` on `user_id`** (70/15/15) so zero customers leak across splits.
  - Leakage-free **expected body-to-size regressor** (trained only on train-split `fit` rows) and **leave-one-out usual size** features.
  - 5-fold out-of-fold train-only smoothed **item fit bias** (`Runs Small`, `True to Size`, `Runs Large`).
  - Compares **Majority Baseline**, **Logistic Regression**, **Random Forest**, **LightGBM (Balanced)**, and **LightGBM (Calibrated)** using **Macro F1**, per-class Precision/Recall/F1, Log Loss, ROC-AUC, Calibration Curve, and Confusion Matrix.
- **FastAPI Backend (`backend/`):**
  - `GET /health`
  - `GET /api/items` (real curated catalog items with historical fit rates)
  - `GET /api/model-stats` (full benchmark metrics, slices, calibration, feature importance)
  - `POST /api/predict` (calibrated probabilities + **real LightGBM TreeSHAP** factor explanations)
  - `POST /api/recommend-size` (evaluates US sizes XS 0 → XXL 18 and picks the best fit)
  - `POST /api/brand-compare` (**23 brands** side-by-side — India ethnic & fusion, western, and global brands including **Fabindia, Biba, W for Woman, Aurelia, Global Desi, Zudio, Savana, Max Fashion, Westside, Roadster, Pantaloons, AJIO, ONLY, Vero Moda, Allen Solly, Zara, H&M, Mango, Levi's, Nike, Forever 21, RentTheRunway, ModCloth**)
  - **Auth & Saved Profile (SQLite + scrypt hashing):** `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/profile`, `GET/POST/DELETE /api/history`
- **Interactive Animated UI (`frontend/`):**
  - **React + Vite + Tailwind CSS + Framer Motion + Recharts**
  - Live **morphing SVG Body & Fit Silhouette** reacting in real time to measurements, body type, category, and garment ease.
  - Spring-animated **`too small` / `fit` / `too large` probability bars** with dynamic ambient mood glow and a dedicated **Check My Best Fit** button.
  - Shared-element **US Size Scrubber** with `BEST` match indicator.
  - **Why This Prediction?** diverging TreeSHAP contribution breakdown.
  - **Brands**, **Catalog**, and **Model Lab** dashboard views + **Login / Saved Fits Drawer**.

## Deployment (Render Blueprint)
This repo ships with [render.yaml](render.yaml) to deploy **both** the FastAPI backend and the compiled React SPA as a single Render web service:
1. Open [Render Dashboard](https://dashboard.render.com/) → **New + → Blueprint**.
2. Select `mansishete14/fitlume-ai` (branch `main`) and click **Apply**.

## Quick Start (Local)

### 1. Run Backend API
```powershell
.\.venv\Scripts\uvicorn.exe app.main:app --app-dir backend --reload --port 8000
```

### 2. Run Frontend UI
```powershell
cd frontend
npm run dev
```

Open **http://localhost:5173**!

### Or run both in one click
```powershell
.\start_app.ps1
```

## Retrain ML Pipeline
```powershell
.\.venv\Scripts\python.exe ml\preprocess.py
.\.venv\Scripts\python.exe ml\train.py
```

## Run Backend Tests
```powershell
.\.venv\Scripts\pytest.exe backend\tests
```
