"""
Train and evaluate Smart Clothing Size Predictor models on the unified
RentTheRunway + ModCloth dataset (275K+ fit reviews).

Key ML practices enforced:
- Strict GroupShuffleSplit on user_id (70/15/15) so no customer leaks across splits.
- Expected body-to-size regressor trained ONLY on train-split `fit` rows.
- Leave-one-out user usual size computed ONLY from other ordered sizes of the same user
  (never using the current row's fit label).
- Item fit bias & popularity stats computed ONLY from the train split (smoothed).
- Preprocessing pipelines fitted ONLY on train split.
- Multiple models compared using Macro F1, Weighted F1, per-class F1, Log Loss,
  Confusion Matrix, and Calibration (not just accuracy!).
"""
from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    log_loss,
    precision_recall_fscore_support,
    roc_auc_score,
)
from sklearn.model_selection import GroupShuffleSplit, KFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "processed" / "combined_fit.pkl"
ARTIFACT_DIR = ROOT / "ml" / "artifacts"

CLASS_NAMES = ["small", "fit", "large"]

# Human-readable US sizing anchors mapped to dataset numeric size scales
US_SIZE_SCALE_RTR = [
    {"label": "XS (0)", "short": "0", "letter": "XS", "size_num": 1},
    {"label": "XS (2)", "short": "2", "letter": "XS", "size_num": 4},
    {"label": "S (4)", "short": "4", "letter": "S", "size_num": 8},
    {"label": "M (6)", "short": "6", "letter": "M", "size_num": 12},
    {"label": "M (8)", "short": "8", "letter": "M", "size_num": 14},
    {"label": "L (10)", "short": "10", "letter": "L", "size_num": 16},
    {"label": "L (12)", "short": "12", "letter": "L", "size_num": 20},
    {"label": "XL (14)", "short": "14", "letter": "XL", "size_num": 24},
    {"label": "XL (16)", "short": "16", "letter": "XL", "size_num": 28},
    {"label": "XXL (18)", "short": "18", "letter": "XXL", "size_num": 32},
]

CATEGORY_LIST = ["dress", "gown", "top", "bottom", "skirt", "jumpsuit", "outerwear", "other"]
BODY_TYPE_LIST = ["hourglass", "athletic", "pear", "petite", "full bust", "straight & narrow", "apple", "unknown"]
SOURCE_LIST = ["renttherunway", "modcloth"]

FEATURE_COLS_NUM = [
    "size_num",
    "height_in",
    "weight_lbs",
    "bra_band",
    "cup_rank",
    "bust_approx_in",
    "hips_in",
    "age",
    "bmi",
    "expected_size",
    "size_vs_expected",
    "user_usual_size",
    "size_diff_usual",
    "has_usual_size",
    "has_weight",
    "has_bra",
    "has_body_type",
    "has_hips",
    "item_fit_bias",
    "item_small_rate",
    "item_large_rate",
    "item_size_offset",
    "item_log_count",
]
FEATURE_COLS_CAT = ["source", "category_group", "body_type"]


def compute_loo_user_usual_size(df: pd.DataFrame) -> pd.DataFrame:
    """
    Compute leave-one-out average of a user's OTHER ordered sizes (never using `fit` target).
    Single-review users receive NaN and has_usual_size=0.
    """
    out = df.copy()
    grp_sum = out.groupby("user_id")["size_num"].transform("sum")
    grp_cnt = out.groupby("user_id")["size_num"].transform("count")
    loo_mean = np.where(grp_cnt > 1, (grp_sum - out["size_num"]) / (grp_cnt - 1), np.nan)
    out["user_usual_size"] = loo_mean
    out["has_usual_size"] = (grp_cnt > 1).astype(int)
    out["size_diff_usual"] = np.where(
        out["has_usual_size"] == 1,
        out["size_num"] - out["user_usual_size"],
        0.0,
    )
    return out


def fit_expected_size_model(train_df: pd.DataFrame) -> lgb.LGBMRegressor:
    """Train body-to-expected-size regressor ONLY on train-split rows that actually fit."""
    fit_rows = train_df[train_df["fit"] == 1].copy()
    body_num = ["height_in", "weight_lbs", "bra_band", "cup_rank", "bust_approx_in", "hips_in", "bmi", "has_weight", "has_bra"]
    body_cat = ["source", "body_type", "category_group"]
    X = fit_rows[body_num + body_cat].copy()
    for c in body_cat:
        X[c] = X[c].astype("category")
    y = fit_rows["size_num"].values

    reg = lgb.LGBMRegressor(
        n_estimators=220,
        learning_rate=0.05,
        num_leaves=31,
        subsample_for_bin=100000,
        min_child_samples=40,
        random_state=42,
        n_jobs=-1,
        verbose=-1,
    )
    reg.fit(X, y)
    return reg


def apply_expected_size(df: pd.DataFrame, reg: lgb.LGBMRegressor) -> pd.DataFrame:
    out = df.copy()
    body_num = ["height_in", "weight_lbs", "bra_band", "cup_rank", "bust_approx_in", "hips_in", "bmi", "has_weight", "has_bra"]
    body_cat = ["source", "body_type", "category_group"]
    X = out[body_num + body_cat].copy()
    for c in body_cat:
        X[c] = pd.Categorical(
            X[c],
            categories=SOURCE_LIST if c == "source" else (BODY_TYPE_LIST if c == "body_type" else CATEGORY_LIST),
        )
    out["expected_size"] = reg.predict(X)
    out["size_vs_expected"] = out["size_num"] - out["expected_size"]
    return out


def apply_oof_item_stats_train(train_df: pd.DataFrame, n_splits: int = 5, smoothing: float = 25.0) -> pd.DataFrame:
    """
    Compute OUT-OF-FOLD smoothed item target encoding on train_df so no row ever sees
    its own target label (prevents severe overfitting to item_small_rate / item_large_rate!).
    """
    out = train_df.copy().reset_index(drop=True)
    global_small = float((out["fit"] == 0).mean())
    global_large = float((out["fit"] == 2).mean())

    for col in ["item_small_rate", "item_large_rate", "item_fit_bias", "item_size_offset", "item_log_count"]:
        out[col] = 0.0
    out["item_small_rate"] = global_small
    out["item_large_rate"] = global_large
    out["item_fit_bias"] = global_large - global_small

    kf = KFold(n_splits=n_splits, shuffle=True, random_state=42)
    for fit_idx, val_idx in kf.split(out):
        fold_stats, fold_defaults = compute_item_stats(out.iloc[fit_idx], smoothing=smoothing)
        val_ids = out.iloc[val_idx]["item_id"].astype(str).values
        out.loc[val_idx, "item_small_rate"] = [fold_stats.get(i, fold_defaults)["item_small_rate"] for i in val_ids]
        out.loc[val_idx, "item_large_rate"] = [fold_stats.get(i, fold_defaults)["item_large_rate"] for i in val_ids]
        out.loc[val_idx, "item_fit_bias"] = [fold_stats.get(i, fold_defaults)["item_fit_bias"] for i in val_ids]
        out.loc[val_idx, "item_size_offset"] = [fold_stats.get(i, fold_defaults)["item_size_offset"] for i in val_ids]
        out.loc[val_idx, "item_log_count"] = [fold_stats.get(i, fold_defaults)["item_log_count"] for i in val_ids]
    return out


def compute_item_stats(train_df: pd.DataFrame, smoothing: float = 25.0) -> tuple[dict[str, dict[str, float]], dict[str, float]]:
    """Compute smoothed item-level fit bias strictly from the train split."""
    global_small = float((train_df["fit"] == 0).mean())
    global_large = float((train_df["fit"] == 2).mean())
    global_avg_size = float(train_df["size_num"].mean())

    g = train_df.groupby("item_id").agg(
        count=("fit", "count"),
        small_cnt=("fit", lambda s: int((s == 0).sum())),
        large_cnt=("fit", lambda s: int((s == 2).sum())),
        avg_size=("size_num", "mean"),
        avg_size_vs_exp=("size_vs_expected", "mean"),
    )

    stats: dict[str, dict[str, float]] = {}
    for item_id, row in g.iterrows():
        n = float(row["count"])
        sr = (float(row["small_cnt"]) + smoothing * global_small) / (n + smoothing)
        lr = (float(row["large_cnt"]) + smoothing * global_large) / (n + smoothing)
        bias = lr - sr  # positive = runs large, negative = runs small
        stats[str(item_id)] = {
            "count": int(n),
            "item_small_rate": round(sr, 5),
            "item_large_rate": round(lr, 5),
            "item_fit_bias": round(bias, 5),
            "item_size_offset": round(float(row["avg_size_vs_exp"]), 5),
            "item_log_count": round(float(np.log1p(n)), 5),
            "avg_size": round(float(row["avg_size"]), 2),
        }

    defaults = {
        "item_small_rate": round(global_small, 5),
        "item_large_rate": round(global_large, 5),
        "item_fit_bias": round(global_large - global_small, 5),
        "item_size_offset": 0.0,
        "item_log_count": 0.0,
        "global_avg_size": round(global_avg_size, 2),
    }
    return stats, defaults


def apply_item_stats(
    df: pd.DataFrame,
    item_stats: dict[str, dict[str, float]],
    defaults: dict[str, float],
) -> pd.DataFrame:
    out = df.copy()
    ids = out["item_id"].astype(str).values
    out["item_small_rate"] = [item_stats.get(i, defaults)["item_small_rate"] for i in ids]
    out["item_large_rate"] = [item_stats.get(i, defaults)["item_large_rate"] for i in ids]
    out["item_fit_bias"] = [item_stats.get(i, defaults)["item_fit_bias"] for i in ids]
    out["item_size_offset"] = [item_stats.get(i, defaults)["item_size_offset"] for i in ids]
    out["item_log_count"] = [item_stats.get(i, defaults)["item_log_count"] for i in ids]
    return out


def prepare_categoricals(df: pd.DataFrame) -> pd.DataFrame:
    out = df[FEATURE_COLS_NUM + FEATURE_COLS_CAT].copy()
    out["source"] = pd.Categorical(out["source"], categories=SOURCE_LIST)
    out["category_group"] = pd.Categorical(out["category_group"], categories=CATEGORY_LIST)
    out["body_type"] = pd.Categorical(out["body_type"], categories=BODY_TYPE_LIST)
    return out


def evaluate_predictions(name: str, y_true: np.ndarray, y_proba: np.ndarray, y_pred: np.ndarray | None = None) -> dict[str, Any]:
    if y_pred is None:
        y_pred = y_proba.argmax(axis=1)
    acc = float(accuracy_score(y_true, y_pred))
    macro_f1 = float(f1_score(y_true, y_pred, average="macro"))
    weighted_f1 = float(f1_score(y_true, y_pred, average="weighted"))
    p, r, f1, sup = precision_recall_fscore_support(y_true, y_pred, labels=[0, 1, 2], zero_division=0)
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1, 2]).tolist()
    try:
        ll = float(log_loss(y_true, np.clip(y_proba, 1e-6, 1 - 1e-6), labels=[0, 1, 2]))
    except Exception:
        ll = None
    try:
        auc = float(roc_auc_score(y_true, y_proba, multi_class="ovr", average="macro"))
    except Exception:
        auc = None

    return {
        "name": name,
        "accuracy": round(acc, 4),
        "macro_f1": round(macro_f1, 4),
        "weighted_f1": round(weighted_f1, 4),
        "log_loss": round(ll, 4) if ll is not None else None,
        "roc_auc_ovr": round(auc, 4) if auc is not None else None,
        "per_class": {
            CLASS_NAMES[i]: {
                "precision": round(float(p[i]), 4),
                "recall": round(float(r[i]), 4),
                "f1": round(float(f1[i]), 4),
                "support": int(sup[i]),
            }
            for i in range(3)
        },
        "confusion_matrix": cm,
    }


def build_calibration_summary(y_true: np.ndarray, y_proba: np.ndarray) -> list[dict[str, float]]:
    """5-bin calibration summary for the `fit` class (class index 1)."""
    p_fit = y_proba[:, 1]
    y_fit = (y_true == 1).astype(int)
    bins = np.linspace(0.0, 1.0, 9)
    out = []
    for i in range(len(bins) - 1):
        mask = (p_fit >= bins[i]) & (p_fit < bins[i + 1] if i < len(bins) - 2 else p_fit <= bins[i + 1])
        if mask.sum() >= 50:
            out.append({
                "bin": f"{int(bins[i]*100)}–{int(bins[i+1]*100)}%",
                "predicted": round(float(p_fit[mask].mean()), 4),
                "actual": round(float(y_fit[mask].mean()), 4),
                "count": int(mask.sum()),
            })
    return out


def build_catalog(df: pd.DataFrame, item_stats: dict[str, dict[str, float]]) -> list[dict[str, Any]]:
    """Build a curated real-item catalog from top RentTheRunway & ModCloth items."""
    g = df.groupby(["item_id", "source", "category_group", "raw_category"]).agg(
        reviews=("fit", "count"),
        small_rate=("fit", lambda s: float((s == 0).mean())),
        fit_rate=("fit", lambda s: float((s == 1).mean())),
        large_rate=("fit", lambda s: float((s == 2).mean())),
        avg_size=("size_num", "mean"),
        min_size=("size_num", "min"),
        max_size=("size_num", "max"),
        avg_rating=("rating", "mean"),
    ).reset_index()

    curated_names = {
        "dress": ["Midnight Silk Wrap Dress", "Velvet Midi Cocktail Dress", "Satin Bias Slip Dress", "Pleated Floral A-Line Dress", "Sculpted Corset Midi Dress"],
        "gown": ["Starlight Draped Evening Gown", "Emerald Floor-Length Gown", "Sequin Column Gala Gown"],
        "top": ["Cashmere Ribbed Mockneck", "Poplin Tailored Button-Down", "Cropped Silk Cami Top"],
        "jumpsuit": ["Wide-Leg Atelier Jumpsuit", "Belted Utility Romper"],
        "outerwear": ["Double-Breasted Wool Blazer", "Cropped Bouclé Jacket"],
        "skirt": ["High-Waist Satin Midi Skirt", "Pleated Knit Pencil Skirt"],
        "bottom": ["Tailored Wide-Leg Trousers", "High-Rise Sculpt Jeans"],
    }
    accent_palettes = [
        ["#EC4899", "#7C3AED"],
        ["#F43F5E", "#A855F7"],
        ["#10B981", "#0EA5E9"],
        ["#F59E0B", "#EC4899"],
        ["#6366F1", "#EC4899"],
        ["#14B8A6", "#6366F1"],
    ]

    items: list[dict[str, Any]] = []
    name_idx: dict[str, int] = {}

    # Pick diverse top-reviewed items across categories (favoring RTR so body_type/weight rich)
    targets = [("dress", 5), ("gown", 3), ("top", 3), ("jumpsuit", 2), ("outerwear", 2), ("skirt", 2), ("bottom", 2)]
    for cat, k in targets:
        sub = g[(g["category_group"] == cat) & (g["reviews"] >= 60)].sort_values(
            ["source", "reviews"], ascending=[False, False]
        )
        if len(sub) < k:
            sub = g[g["category_group"] == cat].sort_values("reviews", ascending=False)
        for _, row in sub.head(k).iterrows():
            iid = str(row["item_id"])
            st = item_stats.get(iid, {})
            bias = float(st.get("item_fit_bias", row["large_rate"] - row["small_rate"]))
            if bias <= -0.06:
                tendency = "Runs Small"
            elif bias >= 0.06:
                tendency = "Runs Large"
            else:
                tendency = "True to Size"
            idx = name_idx.get(cat, 0)
            name_idx[cat] = idx + 1
            names = curated_names.get(cat, ["Studio Signature Piece"])
            title = names[idx % len(names)]
            pal = accent_palettes[len(items) % len(accent_palettes)]

            items.append({
                "item_id": iid,
                "name": title,
                "source": row["source"],
                "category_group": cat,
                "raw_category": row["raw_category"],
                "reviews": int(row["reviews"]),
                "small_rate": round(float(row["small_rate"]), 3),
                "fit_rate": round(float(row["fit_rate"]), 3),
                "large_rate": round(float(row["large_rate"]), 3),
                "item_fit_bias": round(bias, 4),
                "sizing_tendency": tendency,
                "avg_size": round(float(row["avg_size"]), 1),
                "avg_rating": round(float(row["avg_rating"]), 1) if pd.notna(row["avg_rating"]) else 8.8,
                "accent_from": pal[0],
                "accent_to": pal[1],
            })
    return items


def build_size_stats(df: pd.DataFrame) -> list[dict[str, Any]]:
    """Compute real average weight/height/bra band per US size anchor (RTR)."""
    rtr = df[(df["source"] == "renttherunway") & (df["fit"] == 1)].copy()
    out = []
    for entry in US_SIZE_SCALE_RTR:
        sn = entry["size_num"]
        sub = rtr[rtr["size_num"].between(sn - 1.5, sn + 1.5)]
        out.append({
            **entry,
            "count": int(len(sub)),
            "median_weight_lbs": round(float(sub["weight_lbs"].median()), 1) if len(sub) > 20 else None,
            "median_height_in": round(float(sub["height_in"].median()), 1) if len(sub) > 20 else None,
            "median_bra_band": round(float(sub["bra_band"].median()), 0) if len(sub) > 20 else None,
        })
    return out


def main() -> None:
    t0 = time.time()
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    df = pd.read_pickle(DATA_PATH)
    print(f"Loaded {len(df):,} rows from {DATA_PATH}")

    # Step 1: Leave-one-out user usual size (uses ONLY other ordered sizes, zero fit-label leakage)
    df = compute_loo_user_usual_size(df)

    # Step 2: Strict GroupShuffleSplit by user_id (70 / 15 / 15)
    gss1 = GroupShuffleSplit(n_splits=1, test_size=0.30, random_state=42)
    train_idx, temp_idx = next(gss1.split(df, df["fit"], groups=df["user_id"]))
    train_df = df.iloc[train_idx].copy()
    temp_df = df.iloc[temp_idx].copy()

    gss2 = GroupShuffleSplit(n_splits=1, test_size=0.50, random_state=42)
    val_rel, test_rel = next(gss2.split(temp_df, temp_df["fit"], groups=temp_df["user_id"]))
    val_df = temp_df.iloc[val_rel].copy()
    test_df = temp_df.iloc[test_rel].copy()

    print(
        f"Group split (zero user overlap): "
        f"train={len(train_df):,} ({train_df['user_id'].nunique():,} users) | "
        f"val={len(val_df):,} ({val_df['user_id'].nunique():,} users) | "
        f"test={len(test_df):,} ({test_df['user_id'].nunique():,} users)"
    )

    # Verify zero user overlap
    assert set(train_df["user_id"]).isdisjoint(set(val_df["user_id"]))
    assert set(train_df["user_id"]).isdisjoint(set(test_df["user_id"]))
    assert set(val_df["user_id"]).isdisjoint(set(test_df["user_id"]))

    # Step 3: Expected size regressor fitted ONLY on train-split fit rows
    print("Fitting expected-size body regressor on train split...")
    exp_reg = fit_expected_size_model(train_df)
    train_df = apply_expected_size(train_df, exp_reg)
    val_df = apply_expected_size(val_df, exp_reg)
    test_df = apply_expected_size(test_df, exp_reg)

    # Step 4: Out-of-fold smoothed item fit stats for train (prevents target leakage!),
    # and full train-only stats for val/test/inference.
    print("Computing out-of-fold train-only smoothed item fit bias (zero self-leakage)...")
    item_stats, item_defaults = compute_item_stats(train_df, smoothing=25.0)
    train_df = apply_oof_item_stats_train(train_df, n_splits=5, smoothing=25.0)
    val_df = apply_item_stats(val_df, item_stats, item_defaults)
    test_df = apply_item_stats(test_df, item_stats, item_defaults)

    X_train = prepare_categoricals(train_df)
    y_train = train_df["fit"].values
    X_val = prepare_categoricals(val_df)
    y_val = val_df["fit"].values
    X_test = prepare_categoricals(test_df)
    y_test = test_df["fit"].values

    results: list[dict[str, Any]] = []

    # Model 1: Naive majority baseline
    print("\n[1/4] Training Majority Class Baseline...")
    dummy = DummyClassifier(strategy="most_frequent")
    dummy.fit(X_train, y_train)
    results.append(evaluate_predictions("Majority Baseline", y_test, dummy.predict_proba(X_test)))

    # Model 2: Logistic Regression (balanced) on train-only preprocessor
    print("[2/4] Training Logistic Regression (balanced)...")
    # Sample 120K for fast LR? Full 192K is fast with lbfgs in sklearn too!
    lr_prep = ColumnTransformer(
        transformers=[
            ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler())]), FEATURE_COLS_NUM),
            ("cat", OneHotEncoder(handle_unknown="ignore"), FEATURE_COLS_CAT),
        ]
    )
    lr_pipe = Pipeline([
        ("prep", lr_prep),
        ("clf", LogisticRegression(max_iter=400, class_weight="balanced", C=1.0, random_state=42)),
    ])
    lr_pipe.fit(X_train, y_train)
    results.append(evaluate_predictions("Logistic Regression", y_test, lr_pipe.predict_proba(X_test)))

    # Model 3: Random Forest (balanced_subsample) - subsample 80k train rows for reasonable RAM/time
    print("[3/4] Training Random Forest (balanced_subsample)...")
    rf_idx = np.random.RandomState(42).choice(len(X_train), size=min(80000, len(X_train)), replace=False)
    rf_prep = ColumnTransformer(
        transformers=[
            ("num", SimpleImputer(strategy="median"), FEATURE_COLS_NUM),
            ("cat", OneHotEncoder(handle_unknown="ignore"), FEATURE_COLS_CAT),
        ]
    )
    rf_pipe = Pipeline([
        ("prep", rf_prep),
        ("clf", RandomForestClassifier(
            n_estimators=160,
            max_depth=14,
            min_samples_leaf=20,
            class_weight="balanced_subsample",
            random_state=42,
            n_jobs=-1,
        )),
    ])
    rf_pipe.fit(X_train.iloc[rf_idx], y_train[rf_idx])
    results.append(evaluate_predictions("Random Forest", y_test, rf_pipe.predict_proba(X_test)))

    # Model 4a: LightGBM (balanced class weights -> strong Macro F1!)
    print("[4/4] Training LightGBM (Balanced + Calibrated Natural)...")
    lgb_bal = lgb.LGBMClassifier(
        objective="multiclass",
        num_class=3,
        n_estimators=700,
        learning_rate=0.04,
        num_leaves=47,
        min_child_samples=80,
        subsample=0.8,
        subsample_freq=1,
        colsample_bytree=0.72,
        reg_alpha=1.0,
        reg_lambda=2.5,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
        verbose=-1,
    )
    lgb_bal.fit(
        X_train,
        y_train,
        eval_set=[(X_val, y_val)],
        callbacks=[lgb.early_stopping(stopping_rounds=45, verbose=False)],
    )
    bal_test_proba = lgb_bal.predict_proba(X_test)
    results.append(evaluate_predictions("LightGBM (Balanced)", y_test, bal_test_proba))

    # Model 4b: LightGBM (natural priors -> accurately calibrated fit probabilities for UI bars!)
    lgb_nat = lgb.LGBMClassifier(
        objective="multiclass",
        num_class=3,
        n_estimators=700,
        learning_rate=0.04,
        num_leaves=47,
        min_child_samples=80,
        subsample=0.8,
        subsample_freq=1,
        colsample_bytree=0.72,
        reg_alpha=1.0,
        reg_lambda=2.5,
        random_state=42,
        n_jobs=-1,
        verbose=-1,
    )
    lgb_nat.fit(
        X_train,
        y_train,
        eval_set=[(X_val, y_val)],
        callbacks=[lgb.early_stopping(stopping_rounds=40, verbose=False)],
    )
    nat_test_proba = lgb_nat.predict_proba(X_test)
    # Also compute balanced-threshold decision using inverse class prior on validation
    class_priors = np.bincount(y_train, minlength=3) / len(y_train)
    nat_eval = evaluate_predictions("LightGBM (Calibrated)", y_test, nat_test_proba)
    # Report risk-aware Macro F1 when predicting via prior-adjusted argmax
    prior_adj_pred = (nat_test_proba / class_priors).argmax(axis=1)
    nat_eval["macro_f1_prior_adjusted"] = round(float(f1_score(y_test, prior_adj_pred, average="macro")), 4)
    results.append(nat_eval)

    print("\n=== TEST SET MODEL COMPARISON ===")
    for r in results:
        print(
            f"  {r['name']:24s} | Acc={r['accuracy']:.4f} | MacroF1={r['macro_f1']:.4f} "
            f"| WeightedF1={r['weighted_f1']:.4f} | LogLoss={r['log_loss']} | AUC={r['roc_auc_ovr']}"
        )

    # Feature importance from calibrated LightGBM
    imp_raw = lgb_nat.booster_.feature_importance(importance_type="gain")
    feat_names = list(X_train.columns)
    imp_total = float(imp_raw.sum()) or 1.0
    feat_imp = sorted(
        [
            {"feature": f, "importance": round(float(v / imp_total), 4)}
            for f, v in zip(feat_names, imp_raw)
        ],
        key=lambda x: x["importance"],
        reverse=True,
    )

    # Slice error analysis on test set by category and body type
    test_pred_bal = bal_test_proba.argmax(axis=1)
    cat_slices = []
    for cat in CATEGORY_LIST:
        m = (test_df["category_group"].values == cat)
        if m.sum() >= 100:
            cat_slices.append({
                "category": cat,
                "count": int(m.sum()),
                "macro_f1": round(float(f1_score(y_test[m], test_pred_bal[m], average="macro")), 4),
                "fit_rate": round(float((y_test[m] == 1).mean()), 4),
            })
    bt_slices = []
    for bt in BODY_TYPE_LIST:
        m = (test_df["body_type"].values == bt)
        if m.sum() >= 150:
            bt_slices.append({
                "body_type": bt,
                "count": int(m.sum()),
                "macro_f1": round(float(f1_score(y_test[m], test_pred_bal[m], average="macro")), 4),
                "fit_rate": round(float((y_test[m] == 1).mean()), 4),
            })

    # Class balance summary
    vc = df["fit"].value_counts().sort_index()
    class_balance = [
        {"label": "Too Small", "key": "small", "count": int(vc.get(0, 0)), "pct": round(float(vc.get(0, 0) / len(df) * 100), 1)},
        {"label": "Fit", "key": "fit", "count": int(vc.get(1, 0)), "pct": round(float(vc.get(1, 0) / len(df) * 100), 1)},
        {"label": "Too Large", "key": "large", "count": int(vc.get(2, 0)), "pct": round(float(vc.get(2, 0) / len(df) * 100), 1)},
    ]

    # Dataset source breakdown
    source_breakdown = []
    for src in SOURCE_LIST:
        s = df[df["source"] == src]
        source_breakdown.append({
            "source": "RentTheRunway" if src == "renttherunway" else "ModCloth",
            "reviews": int(len(s)),
            "customers": int(s["user_id"].nunique()),
            "items": int(s["item_id"].nunique()),
        })

    # Build catalog & size stats
    catalog = build_catalog(df, item_stats)
    size_stats = build_size_stats(df)

    # Save baseline medians for inference fallback
    medians = {
        col: round(float(train_df[col].median()), 4)
        for col in FEATURE_COLS_NUM
        if train_df[col].notna().any()
    }

    # Save bundle (compact & fast for FastAPI serving)
    bundle = {
        "model_calibrated": lgb_nat,
        "model_balanced": lgb_bal,
        "expected_size_model": exp_reg,
        "feature_cols_num": FEATURE_COLS_NUM,
        "feature_cols_cat": FEATURE_COLS_CAT,
        "category_list": CATEGORY_LIST,
        "body_type_list": BODY_TYPE_LIST,
        "source_list": SOURCE_LIST,
        "class_names": CLASS_NAMES,
        "class_priors": class_priors.tolist(),
        "item_stats": item_stats,
        "item_defaults": item_defaults,
        "medians": medians,
        "us_size_scale": US_SIZE_SCALE_RTR,
    }
    joblib.dump(bundle, ARTIFACT_DIR / "model_bundle.joblib", compress=3)

    metrics = {
        "dataset": {
            "total_reviews": int(len(df)),
            "total_customers": int(df["user_id"].nunique()),
            "total_items": int(df["item_id"].nunique()),
            "train_rows": int(len(train_df)),
            "val_rows": int(len(val_df)),
            "test_rows": int(len(test_df)),
            "sources": source_breakdown,
            "class_balance": class_balance,
        },
        "models": results,
        "feature_importance": feat_imp[:14],
        "calibration_fit_class": build_calibration_summary(y_test, nat_test_proba),
        "slices": {
            "by_category": cat_slices,
            "by_body_type": bt_slices,
        },
        "size_scale": size_stats,
        "training_seconds": round(time.time() - t0, 1),
    }
    with open(ARTIFACT_DIR / "metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)
    with open(ARTIFACT_DIR / "catalog.json", "w", encoding="utf-8") as f:
        json.dump(catalog, f, indent=2)

    print(f"\nAll artifacts saved to {ARTIFACT_DIR} in {metrics['training_seconds']}s!")


if __name__ == "__main__":
    main()
