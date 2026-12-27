# FitLume AI (`fitlume.ai`) — Smart Clothing Size Predictor

Full-stack interactive ML web app trained on the **real UCSD RentTheRunway + ModCloth fit dataset** (**275K+ fit reviews**, **153K+ customers**, **7.2K+ clothing items**) to predict whether a garment will be **`Too Small`**, **`Fit`**, or **`Too Large`** before you order.

## Highlights
- **Real ML Pipeline (`ml/`):**
  - Unified preprocessing across ModCloth & RentTheRunway (height/weight/bust/bra/cup/category normalization).
  - Strict **`GroupShuffleSplit` on `user_id`** (70/15/15) so zero customers leak across splits.
  - Leakage-free **expected body-to-size regressor** (trained only on train-split `fit` rows) and **leave-one-out usual size** features.
  - Train-only smoothed **item fit bias** (`Runs Small`, `True to Size`, `Runs Large`).
  - Compares **Majority Baseline**, **Logistic Regression**, **Random Forest**, **LightGBM (Balanced)**, and **LightGBM (Calibrated)** using **Macro F1**, per-class Precision/Recall/F1, Log Loss, ROC-AUC, Calibration Curve, and Confusion Matrix.
- **FastAPI Backend (`backend/`):**
  - `GET /health`
  - `GET /api/items` (real curated catalog items with historical fit rates)
  - `GET /api/model-stats` (full benchmark metrics, slices, calibration, feature importance)
  - `POST /api/predict` (calibrated probabilities + **real LightGBM TreeSHAP** factor explanations)
  - `POST /api/recommend-size` (vectorized evaluation across US sizes XS 0 → XXL 18)
- **Interactive Animated UI (`frontend/`):**
  - **React + Vite + Tailwind CSS + Framer Motion + Recharts**
  - Live **morphing SVG Body & Fit Silhouette** reacting in real time to measurements, body type, category, and garment ease.
  - Spring-animated **`too small` / `fit` / `too large` probability bars** with dynamic ambient mood glow.
  - Shared-element **US Size Scrubber** with `BEST` match indicator.
  - **Why This Prediction?** diverging SHAP contribution breakdown.
  - **Catalog** & **Model Lab** dashboard views.

## Quick Start

### 1. Run Backend API
```powershell
cd C:\Users\mansi shete\Downloads\smart-size-predictor
.\.venv\Scripts\uvicorn.exe app.main:app --app-dir backend --reload --port 8000
```

### 2. Run Frontend UI
```powershell
cd C:\Users\mansi shete\Downloads\smart-size-predictor\frontend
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
