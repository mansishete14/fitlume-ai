from __future__ import annotations

from typing import Any

# Standardized reference size-chart offsets relative to US baseline sizing
# (e.g., Zara runs ~0.8 size smaller so shoppers typically size UP;
#  H&M / Westside / Old Navy-style fits run slightly roomier).
# Note: RentTheRunway and ModCloth rows are directly anchored to our 275K dataset.
US_SIZE_SEQUENCE = ["XS (0)", "XS (2)", "S (4)", "M (6)", "M (8)", "L (10)", "L (12)", "XL (14)", "XL (16)", "XXL (18)"]
LETTER_SEQUENCE = ["XS", "XS", "S", "M", "M", "L", "L", "XL", "XL", "XXL"]
INDEX_TO_SIZE_NUM = [1, 4, 8, 12, 14, 16, 20, 24, 28, 32]
INDIA_ALPHA_MAP = ["XS", "XS", "S", "M", "M", "L", "L", "XL", "XXL", "3XL"]

BRAND_CATALOG: list[dict[str, Any]] = [
    {
        "id": "zara",
        "name": "Zara",
        "region": "Global",
        "style": "European Slim Cut",
        "data_source": "Size-Chart Benchmark",
        "offset": 0.9,  # positive = you need to size UP
        "tendency": "Runs Small",
        "accent": "#F43F5E",
        "note": "Narrower shoulders and structured waists; most shoppers size up once in fitted dresses and blazers.",
        "categories": ["dress", "top", "outerwear", "bottom"],
    },
    {
        "id": "hm",
        "name": "H&M",
        "region": "Global / India",
        "style": "Relaxed Everyday",
        "data_source": "Size-Chart Benchmark",
        "offset": -0.25,
        "tendency": "True to Size",
        "accent": "#EC4899",
        "note": "Consistent across Divided & Basics lines; relaxed silhouettes give slight extra ease through hips.",
        "categories": ["dress", "top", "bottom", "outerwear", "skirt"],
    },
    {
        "id": "mango",
        "name": "Mango",
        "region": "Global / India",
        "style": "Tailored Contemporary",
        "data_source": "Size-Chart Benchmark",
        "offset": 0.55,
        "tendency": "Slightly Small",
        "accent": "#A855F7",
        "note": "Crisp tailoring with firmer waistbands in trousers, dresses, and satin slip cuts.",
        "categories": ["dress", "gown", "top", "bottom", "outerwear"],
    },
    {
        "id": "levis",
        "name": "Levi's",
        "region": "Global / India",
        "style": "Structured Denim",
        "data_source": "Size-Chart Benchmark",
        "offset": 0.4,
        "tendency": "Slightly Small",
        "accent": "#6366F1",
        "note": "Non-stretch 100% cotton pieces feel snug initially; stretch blends sit closer to true size.",
        "categories": ["bottom", "skirt", "outerwear", "jumpsuit"],
    },
    {
        "id": "forever21",
        "name": "Forever 21",
        "region": "Global / India",
        "style": "Juniors Fit",
        "data_source": "Size-Chart Benchmark",
        "offset": 0.75,
        "tendency": "Runs Small",
        "accent": "#F59E0B",
        "note": "Shorter torso proportions and slimmer hip allowance compared to standard US womenswear.",
        "categories": ["dress", "top", "skirt", "jumpsuit"],
    },
    {
        "id": "nike",
        "name": "Nike",
        "region": "Global / India",
        "style": "Athletic Performance",
        "data_source": "Size-Chart Benchmark",
        "offset": -0.1,
        "tendency": "True to Size",
        "accent": "#10B981",
        "note": "Designed for movement with stretchy fabrics; size up only if you prefer an oversized streetwear drape.",
        "categories": ["top", "bottom", "outerwear"],
    },
    {
        "id": "westside",
        "name": "Westside (Nuon / LOV)",
        "region": "India",
        "style": "Indian Contemporary",
        "data_source": "Size-Chart Benchmark",
        "offset": -0.45,
        "tendency": "Runs Slightly Large",
        "accent": "#14B8A6",
        "note": "Cut with generous ease around bust and hips for warmer-weather comfort.",
        "categories": ["dress", "top", "bottom", "skirt", "jumpsuit"],
    },
    {
        "id": "myntra_roadster",
        "name": "Roadster / Mast & Harbour",
        "region": "India",
        "style": "Casual Comfort",
        "data_source": "Size-Chart Benchmark",
        "offset": -0.35,
        "tendency": "True to Size",
        "accent": "#38BDF8",
        "note": "Easygoing Indian retail grading; tops and casual dresses tend to be forgiving across bust sizes.",
        "categories": ["dress", "top", "bottom", "outerwear", "jumpsuit"],
    },
    {
        "id": "zudio",
        "name": "Zudio",
        "region": "India",
        "style": "Trendy Fast Fashion",
        "data_source": "Size-Chart Benchmark",
        "offset": 0.45,
        "tendency": "Slightly Small",
        "accent": "#FB7185",
        "note": "Youth-focused slimmer cuts; tops and co-ords run slightly snug compared to classic Indian mall brands.",
        "categories": ["dress", "top", "bottom", "skirt", "jumpsuit"],
    },
    {
        "id": "savana",
        "name": "Savana",
        "region": "India / Global",
        "style": "Gen-Z Statement & Party",
        "data_source": "Size-Chart Benchmark",
        "offset": 0.6,
        "tendency": "Runs Small",
        "accent": "#F472B6",
        "note": "Urbanic's trendy Savana label features fitted bodycon and corset cuts; many shoppers size up once for bust/hip comfort.",
        "categories": ["dress", "gown", "top", "skirt", "jumpsuit", "bottom"],
    },
    {
        "id": "max_fashion",
        "name": "Max Fashion",
        "region": "India",
        "style": "Everyday Value",
        "data_source": "Size-Chart Benchmark",
        "offset": -0.25,
        "tendency": "True to Size",
        "accent": "#22D3EE",
        "note": "Reliable everyday Indian fit with moderate ease through the waist and hips.",
        "categories": ["dress", "top", "bottom", "skirt", "outerwear"],
    },
    {
        "id": "fabindia",
        "name": "Fabindia",
        "region": "India · Ethnic",
        "style": "Artisanal Ethnic",
        "data_source": "Size-Chart Benchmark",
        "offset": -0.55,
        "tendency": "Runs Slightly Large",
        "accent": "#D97706",
        "note": "Traditional breathable cotton silhouettes with relaxed shoulder and waist ease; size down for fitted kurtas.",
        "categories": ["dress", "top", "bottom", "outerwear"],
    },
    {
        "id": "biba",
        "name": "Biba",
        "region": "India · Ethnic",
        "style": "Festive & Fusion",
        "data_source": "Size-Chart Benchmark",
        "offset": 0.2,
        "tendency": "True to Size",
        "accent": "#E11D48",
        "note": "Structured ethnic wear around the bust and armholes; stick to true size or go up for heavy embroidered fabrics.",
        "categories": ["dress", "gown", "top", "bottom", "skirt"],
    },
    {
        "id": "w_for_woman",
        "name": "W for Woman",
        "region": "India · Ethnic",
        "style": "Modern Ethnic",
        "data_source": "Size-Chart Benchmark",
        "offset": -0.1,
        "tendency": "True to Size",
        "accent": "#EC4899",
        "note": "Clean contemporary kurtas and fusion sets tailored specifically to Indian body proportions.",
        "categories": ["dress", "top", "bottom", "outerwear"],
    },
    {
        "id": "aurelia",
        "name": "Aurelia",
        "region": "India · Ethnic",
        "style": "Everyday Ethnic",
        "data_source": "Size-Chart Benchmark",
        "offset": -0.35,
        "tendency": "True to Size",
        "accent": "#F59E0B",
        "note": "Comfortable straight-cut daily kurtas with forgiving bust and hip allowance.",
        "categories": ["dress", "top", "bottom"],
    },
    {
        "id": "global_desi",
        "name": "Global Desi",
        "region": "India · Ethnic",
        "style": "Boho Fusion",
        "data_source": "Size-Chart Benchmark",
        "offset": -0.45,
        "tendency": "Runs Slightly Large",
        "accent": "#10B981",
        "note": "Flowy boho dresses, tunics, and maxi silhouettes built with extra drape.",
        "categories": ["dress", "gown", "top", "skirt", "jumpsuit"],
    },
    {
        "id": "pantaloons",
        "name": "Pantaloons (Annabelle / Honey)",
        "region": "India",
        "style": "Department Classic",
        "data_source": "Size-Chart Benchmark",
        "offset": -0.15,
        "tendency": "True to Size",
        "accent": "#8B5CF6",
        "note": "Balanced Indian department-store sizing across casual and smart-workwear lines.",
        "categories": ["dress", "top", "bottom", "skirt", "outerwear"],
    },
    {
        "id": "ajio_avaasa",
        "name": "AJIO (Avaasa / Fig / Rio)",
        "region": "India · Ethnic",
        "style": "Everyday & Ethnic",
        "data_source": "Size-Chart Benchmark",
        "offset": -0.2,
        "tendency": "True to Size",
        "accent": "#06B6D4",
        "note": "Avaasa kurtas offer relaxed comfort, while Fig/Rio western pieces sit closer to true size.",
        "categories": ["dress", "top", "bottom", "jumpsuit"],
    },
    {
        "id": "only_india",
        "name": "ONLY India",
        "region": "India / Global",
        "style": "European Street Casual",
        "data_source": "Size-Chart Benchmark",
        "offset": 0.65,
        "tendency": "Runs Small",
        "accent": "#F43F5E",
        "note": "Slimmer European grading on fitted tees, dresses, and mid-rise jeans.",
        "categories": ["dress", "top", "bottom", "outerwear", "skirt"],
    },
    {
        "id": "veromoda_india",
        "name": "Vero Moda India",
        "region": "India / Global",
        "style": "Chic Tailored",
        "data_source": "Size-Chart Benchmark",
        "offset": 0.5,
        "tendency": "Slightly Small",
        "accent": "#C084FC",
        "note": "Tailored party dresses and blazers with narrower bust and shoulder allowance.",
        "categories": ["dress", "gown", "top", "outerwear", "bottom"],
    },
    {
        "id": "allen_solly",
        "name": "Allen Solly Woman",
        "region": "India",
        "style": "Smart Workwear",
        "data_source": "Size-Chart Benchmark",
        "offset": 0.15,
        "tendency": "True to Size",
        "accent": "#3B82F6",
        "note": "Crisp office shirts, trousers, and blazers graded close to classic Indian formal sizing.",
        "categories": ["top", "bottom", "outerwear", "dress"],
    },
    {
        "id": "renttherunway",
        "name": "RentTheRunway",
        "region": "US Designer",
        "style": "Occasion & Runway",
        "data_source": "Real Dataset (192K+ reviews)",
        "offset": 0.15,
        "tendency": "True to Size",
        "accent": "#F472B6",
        "note": "Directly modeled from 192,544 real fit reviews; evening gowns and fitted sheaths vary by designer.",
        "categories": ["dress", "gown", "jumpsuit", "top", "outerwear", "skirt"],
    },
    {
        "id": "modcloth",
        "name": "ModCloth",
        "region": "US Vintage",
        "style": "Vintage-Inspired",
        "data_source": "Real Dataset (82K+ reviews)",
        "offset": -0.2,
        "tendency": "True to Size",
        "accent": "#C084FC",
        "note": "Directly modeled from 82,790 real fit reviews; fuller skirts offer extra hip ease.",
        "categories": ["dress", "top", "bottom", "outerwear", "skirt"],
    },
]


def _closest_size_index(size_num: float) -> float:
    """Linearly interpolate dataset size_num onto our 0..9 US size index."""
    if size_num <= INDEX_TO_SIZE_NUM[0]:
        return 0.0
    if size_num >= INDEX_TO_SIZE_NUM[-1]:
        return float(len(INDEX_TO_SIZE_NUM) - 1)
    for i in range(len(INDEX_TO_SIZE_NUM) - 1):
        a, b = INDEX_TO_SIZE_NUM[i], INDEX_TO_SIZE_NUM[i + 1]
        if a <= size_num <= b:
            return i + (size_num - a) / (b - a)
    return 3.0


def compare_brands_for_user(
    *,
    anchor_size_num: float,
    body_type: str,
    cup_rank: float,
    category_group: str = "dress",
) -> dict[str, Any]:
    base_idx = _closest_size_index(anchor_size_num)

    # Slight real-world tailoring adjustment for full bust / pear silhouettes
    extra_full_bust = 0.25 if (body_type == "full bust" or cup_rank >= 5) and category_group in {"dress", "top", "gown", "outerwear"} else 0.0
    extra_pear = 0.2 if body_type == "pear" and category_group in {"bottom", "skirt", "jumpsuit"} else 0.0

    results = []
    for b in BRAND_CATALOG:
        # Structured EU / Slim brands penalize full bust / curves slightly more
        brand_curve_adj = (extra_full_bust + extra_pear) if b["offset"] > 0.3 else 0.0
        effective_pos = max(0.0, min(9.0, base_idx + b["offset"] + brand_curve_adj))
        idx = int(round(effective_pos))
        delta_steps = round(effective_pos - base_idx, 2)

        # Estimate fit confidence for that recommended size (drops slightly if user is right between sizes)
        fractional = abs(effective_pos - idx)
        fit_conf = max(0.68, min(0.92, 0.89 - fractional * 0.30))

        # Action hint vs user's baseline
        if b["offset"] + brand_curve_adj >= 0.55:
            advice = "Size Up"
        elif b["offset"] + brand_curve_adj <= -0.35:
            advice = "Size Down"
        else:
            advice = "True Fit"

        results.append({
            "id": b["id"],
            "name": b["name"],
            "region": b["region"],
            "style": b["style"],
            "data_source": b["data_source"],
            "tendency": b["tendency"],
            "accent": b["accent"],
            "note": b["note"],
            "recommended_us": US_SIZE_SEQUENCE[idx],
            "recommended_letter": LETTER_SEQUENCE[idx],
            "recommended_india": INDIA_ALPHA_MAP[idx],
            "size_index": idx,
            "delta_from_baseline": delta_steps,
            "fit_confidence": round(fit_conf, 3),
            "advice": advice,
            "category_match": category_group in b["categories"],
        })

    base_rounded = int(round(base_idx))
    return {
        "baseline_us": US_SIZE_SEQUENCE[base_rounded],
        "baseline_letter": LETTER_SEQUENCE[base_rounded],
        "baseline_india": INDIA_ALPHA_MAP[base_rounded],
        "baseline_index": base_rounded,
        "anchor_size_num": round(anchor_size_num, 2),
        "brands": results,
    }
