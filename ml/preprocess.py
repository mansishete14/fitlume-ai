"""
Preprocess and unify the UCSD ModCloth and RentTheRunway clothing fit datasets.
Outputs: data/processed/combined_fit.pkl and prints data quality summary.
"""
from __future__ import annotations

import gzip
import json
import re
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
OUT_DIR = ROOT / "data" / "processed"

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

FIT_TO_INT = {"small": 0, "fit": 1, "large": 2}


def _read_json_gz(path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    with gzip.open(path, "rt", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                rows.append(json.loads(line))
    return rows


def parse_height_inches(val: Any) -> float:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return np.nan
    s = str(val).strip().lower()
    # Matches "5ft 6in", "5' 8\"", "5'8", "5ft"
    m = re.match(r"(\d+)\s*(?:ft|')\s*(\d+)?", s)
    if not m:
        return np.nan
    feet = int(m.group(1))
    inches = int(m.group(2)) if m.group(2) else 0
    total = feet * 12 + inches
    if 52 <= total <= 78:
        return float(total)
    return np.nan


def parse_weight_lbs(val: Any) -> float:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return np.nan
    m = re.search(r"(\d+(?:\.\d+)?)", str(val))
    if not m:
        return np.nan
    w = float(m.group(1))
    if 75 <= w <= 350:
        return w
    return np.nan


def parse_bust_string(val: Any) -> tuple[float, float]:
    """Parse RentTheRunway bust strings like '34d', '36dd', '34d+'."""
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return np.nan, np.nan
    s = str(val).strip().lower()
    m = re.match(r"(\d{2})\s*([a-z+]+)", s)
    if not m:
        return np.nan, np.nan
    band = float(m.group(1))
    cup_raw = m.group(2)
    if not (26 <= band <= 54):
        band = np.nan
    cup = float(CUP_MAP.get(cup_raw, np.nan))
    return band, cup


def normalize_category(raw: Any) -> str:
    if raw is None or (isinstance(raw, float) and np.isnan(raw)):
        return "other"
    c = str(raw).strip().lower()
    if c in {"dress", "dresses", "sheath", "shift", "maxi", "mini", "midi", "frock", "wedding", "kaftan", "sundress", "shirtdress", "tunic"}:
        return "dress"
    if c in {"gown", "ballgown", "caftan"}:
        return "gown"
    if c in {"top", "tops", "blouse", "shirt", "sweater", "tank", "tee", "t-shirt", "cami", "hoodie", "sweatshirt", "cardigan", "henley", "knit", "pullover", "turtleneck"}:
        return "top"
    if c in {"bottom", "bottoms", "pant", "pants", "jean", "jeans", "trouser", "trousers", "leggings", "shorts", "culottes", "culotte", "jogger"}:
        return "bottom"
    if c in {"skirt", "skirts"}:
        return "skirt"
    if c in {"jumpsuit", "romper", "overalls", "playsuit"}:
        return "jumpsuit"
    if c in {"jacket", "coat", "blazer", "outerwear", "vest", "cape", "poncho", "parka", "bomber", "kimono", "shrug", "fur", "trench"}:
        return "outerwear"
    return "other"


def load_modcloth(path: Path) -> pd.DataFrame:
    df = pd.DataFrame(_read_json_gz(path))
    out = pd.DataFrame()
    out["user_id"] = "mc_" + df["user_id"].astype(str)
    out["item_id"] = "mc_" + df["item_id"].astype(str)
    out["source"] = "modcloth"
    out["fit_label"] = df["fit"].astype(str).str.strip().str.lower()
    out["fit"] = out["fit_label"].map(FIT_TO_INT)
    out["size_num"] = pd.to_numeric(df["size"], errors="coerce")
    out["height_in"] = df["height"].apply(parse_height_inches)
    out["weight_lbs"] = np.nan
    out["bra_band"] = pd.to_numeric(df.get("bra size"), errors="coerce")
    out.loc[~out["bra_band"].between(26, 54), "bra_band"] = np.nan
    cup_raw = df.get("cup size", pd.Series(np.nan, index=df.index)).astype(str).str.strip().str.lower()
    out["cup_rank"] = cup_raw.map(CUP_MAP).astype(float)
    out["hips_in"] = pd.to_numeric(df.get("hips"), errors="coerce")
    out.loc[~out["hips_in"].between(26, 70), "hips_in"] = np.nan
    out["waist_in"] = pd.to_numeric(df.get("waist"), errors="coerce")
    out.loc[~out["waist_in"].between(20, 60), "waist_in"] = np.nan
    out["age"] = np.nan
    out["body_type"] = "unknown"
    out["raw_category"] = df["category"].astype(str).str.strip().str.lower()
    out["category_group"] = out["raw_category"].apply(normalize_category)
    out["rented_for"] = "everyday"
    out["rating"] = pd.to_numeric(df.get("quality"), errors="coerce") * 2.0  # align 1-5 -> 2-10
    return out


def load_renttherunway(path: Path) -> pd.DataFrame:
    df = pd.DataFrame(_read_json_gz(path))
    out = pd.DataFrame()
    out["user_id"] = "rtr_" + df["user_id"].astype(str)
    out["item_id"] = "rtr_" + df["item_id"].astype(str)
    out["source"] = "renttherunway"
    out["fit_label"] = df["fit"].astype(str).str.strip().str.lower()
    out["fit"] = out["fit_label"].map(FIT_TO_INT)
    out["size_num"] = pd.to_numeric(df["size"], errors="coerce")
    out["height_in"] = df["height"].apply(parse_height_inches)
    out["weight_lbs"] = df["weight"].apply(parse_weight_lbs)
    parsed = df["bust size"].apply(parse_bust_string)
    out["bra_band"] = [p[0] for p in parsed]
    out["cup_rank"] = [p[1] for p in parsed]
    out["hips_in"] = np.nan
    out["waist_in"] = np.nan
    age = pd.to_numeric(df.get("age"), errors="coerce")
    age.loc[~age.between(14, 90)] = np.nan
    out["age"] = age
    bt = df.get("body type", pd.Series("unknown", index=df.index)).fillna("unknown").astype(str).str.strip().str.lower()
    bt = bt.replace({"": "unknown", "none": "unknown", "nan": "unknown"})
    out["body_type"] = bt
    out["raw_category"] = df["category"].astype(str).str.strip().str.lower()
    out["category_group"] = out["raw_category"].apply(normalize_category)
    rf = df.get("rented for", pd.Series("other", index=df.index)).fillna("other").astype(str).str.strip().str.lower()
    out["rented_for"] = rf
    out["rating"] = pd.to_numeric(df.get("rating"), errors="coerce")
    return out


def build_dataset() -> pd.DataFrame:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    mc_path = RAW_DIR / "modcloth_final_data.json.gz"
    rtr_path = RAW_DIR / "renttherunway_final_data.json.gz"

    print("Loading ModCloth...")
    mc = load_modcloth(mc_path)
    print(f"  ModCloth rows: {len(mc):,}, users: {mc['user_id'].nunique():,}, items: {mc['item_id'].nunique():,}")

    print("Loading RentTheRunway...")
    rtr = load_renttherunway(rtr_path)
    print(f"  RentTheRunway rows: {len(rtr):,}, users: {rtr['user_id'].nunique():,}, items: {rtr['item_id'].nunique():,}")

    df = pd.concat([mc, rtr], ignore_index=True)

    # Drop invalid target or missing/impossible size
    before = len(df)
    df = df.dropna(subset=["fit", "size_num"]).copy()
    df = df[df["size_num"].between(0, 60)].copy()
    df["fit"] = df["fit"].astype(int)
    print(f"Dropped {before - len(df):,} rows with missing target/invalid size.")

    # Missingness indicators (informative because ModCloth & RTR differ systematically)
    df["has_weight"] = df["weight_lbs"].notna().astype(int)
    df["has_bra"] = (df["bra_band"].notna() & df["cup_rank"].notna()).astype(int)
    df["has_body_type"] = (df["body_type"] != "unknown").astype(int)
    df["has_hips"] = df["hips_in"].notna().astype(int)

    # Derived body metrics
    height_m = df["height_in"] * 0.0254
    weight_kg = df["weight_lbs"] * 0.453592
    df["bmi"] = np.where((height_m > 0) & (weight_kg > 0), weight_kg / (height_m ** 2), np.nan)
    df.loc[~df["bmi"].between(13, 60), "bmi"] = np.nan

    # Estimate chest circumference approx (band + cup volume proxy)
    df["bust_approx_in"] = np.where(
        df["bra_band"].notna() & df["cup_rank"].notna(),
        df["bra_band"] + df["cup_rank"],
        np.nan,
    )

    out_path = OUT_DIR / "combined_fit.pkl"
    df.to_pickle(out_path)
    print(f"\nSaved combined dataset -> {out_path}")
    print(f"Total rows: {len(df):,} | Users: {df['user_id'].nunique():,} | Items: {df['item_id'].nunique():,}")
    print("Class balance:")
    vc = df["fit_label"].value_counts()
    for lbl in ["small", "fit", "large"]:
        c = int(vc.get(lbl, 0))
        print(f"  {lbl:6s}: {c:7,} ({c / len(df) * 100:.2f}%)")
    print("\nMissingness (%):")
    for col in ["height_in", "weight_lbs", "bra_band", "cup_rank", "hips_in", "age"]:
        print(f"  {col:12s}: {df[col].isna().mean() * 100:.1f}%")
    return df


if __name__ == "__main__":
    build_dataset()
