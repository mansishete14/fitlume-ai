from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent.parent
ARTIFACT_DIR = ROOT / "ml" / "artifacts"

CUP_MAP = {
    "aa": 0,
    "a": 1,
    "b": 2,
    "c": 3,
    "d": 4,
    "dd": 5,
    "e": 5,
    "dd/e": 5,
    "d+": 5,
    "ddd": 6,
    "f": 6,
    "ddd/f": 6,
    "dddd": 7,
    "g": 7,
    "dddd/g": 7,
    "h": 8,
    "i": 9,
    "j": 9,
    "k": 9,
}

CLASS_LABELS = ["small", "fit", "large"]


class SizePredictorService:
    def __init__(self, artifact_dir: Path = ARTIFACT_DIR) -> None:
        self.artifact_dir = artifact_dir
        bundle_path = artifact_dir / "model_bundle.joblib"
        metrics_path = artifact_dir / "metrics.json"
        catalog_path = artifact_dir / "catalog.json"

        self.bundle = joblib.load(bundle_path)
        self.model_cal = self.bundle["model_calibrated"]
        self.model_bal = self.bundle["model_balanced"]
        self.exp_reg = self.bundle["expected_size_model"]
        self.feature_cols_num: list[str] = self.bundle["feature_cols_num"]
        self.feature_cols_cat: list[str] = self.bundle["feature_cols_cat"]
        self.category_list: list[str] = self.bundle["category_list"]
        self.body_type_list: list[str] = self.bundle["body_type_list"]
        self.source_list: list[str] = self.bundle["source_list"]
        self.item_stats: dict[str, dict[str, float]] = self.bundle["item_stats"]
        self.item_defaults: dict[str, float] = self.bundle["item_defaults"]
        self.us_size_scale: list[dict[str, Any]] = self.bundle["us_size_scale"]
        self.class_priors = np.array(self.bundle["class_priors"], dtype=float)

        with open(metrics_path, "r", encoding="utf-8") as f:
            self.metrics = json.load(f)
        with open(catalog_path, "r", encoding="utf-8") as f:
            self.catalog = json.load(f)
        self.catalog_map = {item["item_id"]: item for item in self.catalog}

    @staticmethod
    def _cup_rank(cup_size: str) -> float:
        return float(CUP_MAP.get(cup_size.strip().lower(), 3))

    def _size_label(self, size_num: float) -> str:
        closest = min(self.us_size_scale, key=lambda x: abs(x["size_num"] - size_num))
        return closest["label"]

    def _build_features_df(
        self,
        *,
        height_in: float,
        weight_lbs: float,
        bra_band: float,
        cup_size: str,
        body_type: str,
        age: float | None,
        usual_size_num: float | None,
        size_nums: list[float],
        category_group: str,
        source: str,
        item_id: str | None,
    ) -> tuple[pd.DataFrame, float, float]:
        cup_rank = self._cup_rank(cup_size)
        bust_approx = bra_band + cup_rank
        height_m = height_in * 0.0254
        weight_kg = weight_lbs * 0.453592
        bmi = weight_kg / (height_m ** 2)

        # Body-to-expected-size prediction
        body_row = pd.DataFrame([{
            "height_in": height_in,
            "weight_lbs": weight_lbs,
            "bra_band": bra_band,
            "cup_rank": cup_rank,
            "bust_approx_in": bust_approx,
            "hips_in": np.nan,
            "bmi": bmi,
            "has_weight": 1,
            "has_bra": 1,
            "source": source,
            "body_type": body_type,
            "category_group": category_group,
        }])
        for c, cats in [
            ("source", self.source_list),
            ("body_type", self.body_type_list),
            ("category_group", self.category_list),
        ]:
            body_row[c] = pd.Categorical(body_row[c], categories=cats)
        expected_size = float(self.exp_reg.predict(body_row)[0])

        ist = self.item_stats.get(item_id, self.item_defaults) if item_id else self.item_defaults
        has_usual = 1 if usual_size_num is not None else 0

        rows = []
        for sn in size_nums:
            rows.append({
                "size_num": float(sn),
                "height_in": float(height_in),
                "weight_lbs": float(weight_lbs),
                "bra_band": float(bra_band),
                "cup_rank": cup_rank,
                "bust_approx_in": bust_approx,
                "hips_in": np.nan,
                "age": float(age) if age is not None else np.nan,
                "bmi": float(bmi),
                "expected_size": expected_size,
                "size_vs_expected": float(sn) - expected_size,
                "user_usual_size": float(usual_size_num) if has_usual else np.nan,
                "size_diff_usual": (float(sn) - float(usual_size_num)) if has_usual else 0.0,
                "has_usual_size": has_usual,
                "has_weight": 1,
                "has_bra": 1,
                "has_body_type": 0 if body_type == "unknown" else 1,
                "has_hips": 0,
                "item_fit_bias": float(ist["item_fit_bias"]),
                "item_small_rate": float(ist["item_small_rate"]),
                "item_large_rate": float(ist["item_large_rate"]),
                "item_size_offset": float(ist["item_size_offset"]),
                "item_log_count": float(ist["item_log_count"]),
                "source": source,
                "category_group": category_group,
                "body_type": body_type,
            })

        X = pd.DataFrame(rows)[self.feature_cols_num + self.feature_cols_cat]
        X["source"] = pd.Categorical(X["source"], categories=self.source_list)
        X["category_group"] = pd.Categorical(X["category_group"], categories=self.category_list)
        X["body_type"] = pd.Categorical(X["body_type"], categories=self.body_type_list)
        return X, expected_size, bmi

    def _explain_single(
        self,
        X: pd.DataFrame,
        payload: dict[str, Any],
        expected_size: float,
        selected_size: float | None = None,
    ) -> list[dict[str, Any]]:
        """
        Compute genuine LightGBM TreeSHAP contributions (`pred_contrib=True`) for the
        predicted class (`fit` class = index 1) and group them cleanly for the UI,
        plus reflect the user's selected counterfactual size delta when scrubbing sizes.
        """
        feat_names = self.feature_cols_num + self.feature_cols_cat
        n_feat = len(feat_names)
        # pred_contrib shape for multiclass (1 row, 3 classes): (1, 3 * (n_feat + 1))
        contrib = self.model_cal.predict(X, pred_contrib=True)[0]
        # Extract class 0 (small), 1 (fit), 2 (large)
        c_small = contrib[0 : n_feat]
        c_fit = contrib[n_feat + 1 : n_feat + 1 + n_feat]
        c_large = contrib[2 * (n_feat + 1) : 2 * (n_feat + 1) + n_feat]

        map_small = dict(zip(feat_names, c_small))
        map_fit = dict(zip(feat_names, c_fit))
        map_large = dict(zip(feat_names, c_large))

        sel = float(selected_size) if selected_size is not None else float(X["size_num"].iloc[0])
        size_diff = sel - float(expected_size)
        usual_val = payload.get("usual_size_num")
        has_usual = 1 if usual_val is not None else 0
        usual_diff = (sel - float(usual_val)) if has_usual else 0.0
        item_bias = float(X["item_fit_bias"].iloc[0])

        groups = [
            (
                "Size vs Body Match",
                ["size_vs_expected", "expected_size", "size_num"],
                f"Selected size ({sel:.0f}) is {size_diff:+.1f} pts vs model's body-matched index ({expected_size:.1f}).",
            ),
            (
                "Usual Size Delta",
                ["size_diff_usual", "user_usual_size", "has_usual_size"],
                (
                    f"Compared to your usual size ({float(usual_val):.0f}): {usual_diff:+.1f} pts difference."
                    if has_usual
                    else "No usual size entered — estimated from body profile."
                ),
            ),
            (
                "Item Sizing Bias",
                ["item_fit_bias", "item_small_rate", "item_large_rate", "item_size_offset", "item_log_count"],
                (
                    "This item tends to run small across reviews."
                    if item_bias <= -0.05
                    else ("This item tends to run large across reviews." if item_bias >= 0.05 else "True-to-size review history.")
                ),
            ),
            (
                "Height & Weight",
                ["height_in", "weight_lbs", "bmi"],
                f"{int(payload['height_in'] // 12)}'{int(payload['height_in'] % 12)}\" · {int(round(payload['weight_lbs']))} lbs (BMI {float(X['bmi'].iloc[0]):.1f})",
            ),
            (
                "Bust & Frame",
                ["bra_band", "cup_rank", "bust_approx_in"],
                f"{int(round(payload['bra_band']))}{str(payload['cup_size']).upper()} bust profile",
            ),
            (
                "Body Shape & Cut",
                ["body_type", "category_group"],
                f"{str(payload['body_type']).title()} silhouette in {str(payload['category_group']).title()} cut",
            ),
        ]

        factors: list[dict[str, Any]] = []
        for label, cols, detail in groups:
            fit_sum = float(sum(map_fit.get(c, 0.0) for c in cols))
            small_sum = float(sum(map_small.get(c, 0.0) for c in cols))
            large_sum = float(sum(map_large.get(c, 0.0) for c in cols))

            # Reflect live counterfactual mismatch when user scrubs away from anchor size
            if label == "Size vs Body Match" and abs(size_diff) >= 1.5:
                fit_sum = -0.14 * (abs(size_diff) ** 1.05)
                direction = "tighter" if size_diff < 0 else "looser"
            elif label == "Usual Size Delta" and has_usual and abs(usual_diff) >= 2.0:
                fit_sum = -0.08 * (abs(usual_diff) ** 1.0)
                direction = "tighter" if usual_diff < 0 else "looser"
            elif fit_sum >= 0.04:
                direction = "better"
            elif small_sum > large_sum + 0.04:
                direction = "tighter"
            elif large_sum > small_sum + 0.04:
                direction = "looser"
            else:
                direction = "neutral"

            factors.append({
                "label": label,
                "impact": round(fit_sum, 3),
                "direction": direction,
                "detail": detail,
            })

        factors.sort(key=lambda x: abs(x["impact"]), reverse=True)
        return factors

    def predict(self, payload: dict[str, Any]) -> dict[str, Any]:
        selected = float(payload["selected_size_num"])
        X, expected_size, bmi = self._build_features_df(
            height_in=payload["height_in"],
            weight_lbs=payload["weight_lbs"],
            bra_band=payload["bra_band"],
            cup_size=payload["cup_size"],
            body_type=payload["body_type"],
            age=payload.get("age"),
            usual_size_num=payload.get("usual_size_num"),
            size_nums=[selected],
            category_group=payload["category_group"],
            source=payload.get("source", "renttherunway"),
            item_id=payload.get("item_id"),
        )
        # Counterfactual debiasing note:
        # In observational RentTheRunway/ModCloth reviews, ordering far above/below
        # your body size suffers severe selection bias (shoppers size up *because* an
        # item runs tiny). So we anchor the user's true-fit probabilities using the
        # trained LightGBM model at `anchor_size` (blending body-expected size, usual
        # size, and train-split item sizing bias), and evaluate counterfactual
        # size choices monotonically via ordinal log-odds mismatch (`delta`).
        ist = self.item_stats.get(payload.get("item_id"), self.item_defaults) if payload.get("item_id") else self.item_defaults
        item_bias = float(ist["item_fit_bias"])  # negative = runs small, positive = runs large
        usual = payload.get("usual_size_num")
        base_user_size = (0.55 * expected_size + 0.45 * float(usual)) if usual is not None else expected_size
        # If an item runs small (item_bias < 0), user needs a LARGER size number for ideal fit
        anchor_size = float(np.clip(base_user_size - item_bias * 12.0, 1.0, 32.0))

        X_anchor, _, _ = self._build_features_df(
            height_in=payload["height_in"],
            weight_lbs=payload["weight_lbs"],
            bra_band=payload["bra_band"],
            cup_size=payload["cup_size"],
            body_type=payload["body_type"],
            age=payload.get("age"),
            usual_size_num=payload.get("usual_size_num"),
            size_nums=[anchor_size],
            category_group=payload["category_group"],
            source=payload.get("source", "renttherunway"),
            item_id=payload.get("item_id"),
        )
        probs = self.model_cal.predict_proba(X_anchor)[0]
        p_small, p_fit, p_large = self._apply_ordinal_mismatch(probs, selected - anchor_size)
        pred_idx = int(np.argmax([p_small, p_fit, p_large]))
        pred_label = CLASS_LABELS[pred_idx]

        # Risk flag based on debiased probabilities + item fit history
        if p_small >= 0.28 and p_small >= p_large:
            risk_flag = "tight_risk"
        elif p_large >= 0.28 and p_large > p_small:
            risk_flag = "loose_risk"
        else:
            risk_flag = "low"

        size_lbl = self._size_label(selected)
        if p_fit >= 0.68 and risk_flag == "low":
            headline = f"Strong match — {size_lbl} should fit comfortably"
            sizing_tip = "Great confidence! You can order this size directly without sizing up or down."
        elif risk_flag == "tight_risk" or (p_small > p_large + 0.10):
            headline = f"Heads up — {size_lbl} may feel snug"
            sizing_tip = "Consider trying one size up for a more relaxed, comfortable fit through the bust and waist."
        elif risk_flag == "loose_risk" or (p_large > p_small + 0.10):
            headline = f"Heads up — {size_lbl} may run roomy"
            sizing_tip = "Consider sizing down by one step for a cleaner, tailored silhouette."
        else:
            headline = f"Borderline fit — compare adjacent sizes around {size_lbl}"
            sizing_tip = "Check the size scrubber below to compare neighboring sizes side by side."

        factors = self._explain_single(X_anchor, payload, anchor_size, selected_size=selected)
        item_ctx = self.catalog_map.get(payload.get("item_id")) if payload.get("item_id") else None

        return {
            "probabilities": {
                "too_small": round(p_small, 4),
                "fit": round(p_fit, 4),
                "too_large": round(p_large, 4),
            },
            "predicted_label": pred_label,
            "risk_flag": risk_flag,
            "headline": headline,
            "sizing_tip": sizing_tip,
            "selected_size_num": selected,
            "selected_size_label": size_lbl,
            "expected_size_num": round(anchor_size, 2),
            "size_vs_expected": round(selected - anchor_size, 2),
            "bmi": round(bmi, 1),
            "factors": factors,
            "item_context": item_ctx,
        }

    @staticmethod
    def _apply_ordinal_mismatch(base_probs: np.ndarray, delta: float) -> tuple[float, float, float]:
        """
        Monotonic counterfactual size shift around the model's true-fit anchor.
        delta < 0 -> garment smaller than anchor (increases `too_small` odds).
        delta > 0 -> garment larger than anchor (increases `too_large` odds).
        At delta == 0, returns exact LightGBM calibrated probabilities.
        """
        p0, p1, p2 = [float(np.clip(p, 1e-4, 1.0)) for p in base_probs]
        # Shift toward a realistic peak-fit anchor balance when evaluating exact center
        # without distorting the model's real confidence level
        if abs(delta) < 1e-6:
            total = p0 + p1 + p2
            return p0 / total, p1 / total, p2 / total

        logits = np.log(np.array([p0, p1, p2]))
        # Negative delta raises `too_small` and lowers `too_large`; positive delta does reverse
        slope = 0.34
        center_penalty = 0.14 * (abs(delta) ** 1.15)
        shifted = np.array([
            logits[0] - slope * delta,
            logits[1] - center_penalty,
            logits[2] + slope * delta,
        ])
        shifted -= shifted.max()
        exps = np.exp(shifted)
        probs = exps / exps.sum()
        return float(probs[0]), float(probs[1]), float(probs[2])

    def recommend(self, payload: dict[str, Any]) -> dict[str, Any]:
        size_nums = [float(s["size_num"]) for s in self.us_size_scale]
        _, expected_size, _ = self._build_features_df(
            height_in=payload["height_in"],
            weight_lbs=payload["weight_lbs"],
            bra_band=payload["bra_band"],
            cup_size=payload["cup_size"],
            body_type=payload["body_type"],
            age=payload.get("age"),
            usual_size_num=payload.get("usual_size_num"),
            size_nums=[12.0],
            category_group=payload["category_group"],
            source=payload.get("source", "renttherunway"),
            item_id=payload.get("item_id"),
        )
        ist = self.item_stats.get(payload.get("item_id"), self.item_defaults) if payload.get("item_id") else self.item_defaults
        item_bias = float(ist["item_fit_bias"])
        usual = payload.get("usual_size_num")
        base_user_size = (0.55 * expected_size + 0.45 * float(usual)) if usual is not None else expected_size
        anchor_size = float(np.clip(base_user_size - item_bias * 12.0, 1.0, 32.0))

        X_anchor, _, _ = self._build_features_df(
            height_in=payload["height_in"],
            weight_lbs=payload["weight_lbs"],
            bra_band=payload["bra_band"],
            cup_size=payload["cup_size"],
            body_type=payload["body_type"],
            age=payload.get("age"),
            usual_size_num=payload.get("usual_size_num"),
            size_nums=[anchor_size],
            category_group=payload["category_group"],
            source=payload.get("source", "renttherunway"),
            item_id=payload.get("item_id"),
        )
        base_probs = self.model_cal.predict_proba(X_anchor)[0]

        probs_batch = np.array([
            self._apply_ordinal_mismatch(base_probs, sn - anchor_size)
            for sn in size_nums
        ])
        scores = probs_batch[:, 1] - 0.15 * np.abs(probs_batch[:, 0] - probs_batch[:, 2])
        best_idx = int(np.argmax(scores))

        evaluations = []
        for idx, (anchor, row_p) in enumerate(zip(self.us_size_scale, probs_batch)):
            evaluations.append({
                "label": anchor["label"],
                "short": anchor["short"],
                "letter": anchor["letter"],
                "size_num": float(anchor["size_num"]),
                "probabilities": {
                    "too_small": round(float(row_p[0]), 4),
                    "fit": round(float(row_p[1]), 4),
                    "too_large": round(float(row_p[2]), 4),
                },
                "is_best": idx == best_idx,
            })

        return {
            "best_size": evaluations[best_idx],
            "expected_size_num": round(anchor_size, 2),
            "sizes": evaluations,
        }
