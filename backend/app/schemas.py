from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

BodyType = Literal[
    "hourglass",
    "athletic",
    "pear",
    "petite",
    "full bust",
    "straight & narrow",
    "apple",
    "unknown",
]

CategoryGroup = Literal[
    "dress",
    "gown",
    "top",
    "bottom",
    "skirt",
    "jumpsuit",
    "outerwear",
    "other",
]


class PredictionRequest(BaseModel):
    height_in: float = Field(..., ge=52, le=78, description="Height in inches (52-78)")
    weight_lbs: float = Field(..., ge=75, le=350, description="Weight in pounds (75-350)")
    bra_band: float = Field(..., ge=26, le=52, description="Bra band size (26-52)")
    cup_size: str = Field(..., description="Cup size (AA, A, B, C, D, DD, DDD, G, H, I)")
    body_type: BodyType = Field("hourglass", description="Body shape profile")
    age: Optional[float] = Field(29, ge=14, le=90)
    usual_size_num: Optional[float] = Field(
        None, ge=0, le=58, description="Customer's usual dataset size index (optional)"
    )
    selected_size_num: float = Field(12, ge=0, le=58, description="Item size index to evaluate")
    category_group: CategoryGroup = Field("dress")
    source: Literal["renttherunway", "modcloth"] = Field("renttherunway")
    item_id: Optional[str] = Field(None, description="Optional real catalog item_id")


class RecommendRequest(BaseModel):
    height_in: float = Field(..., ge=52, le=78)
    weight_lbs: float = Field(..., ge=75, le=350)
    bra_band: float = Field(..., ge=26, le=52)
    cup_size: str = Field(...)
    body_type: BodyType = Field("hourglass")
    age: Optional[float] = Field(29, ge=14, le=90)
    usual_size_num: Optional[float] = Field(None, ge=0, le=58)
    category_group: CategoryGroup = Field("dress")
    source: Literal["renttherunway", "modcloth"] = Field("renttherunway")
    item_id: Optional[str] = Field(None)


class FitProbabilities(BaseModel):
    too_small: float
    fit: float
    too_large: float


class ExplanationFactor(BaseModel):
    label: str
    impact: float = Field(..., description="Positive pushes toward better fit / size up note")
    direction: Literal["tighter", "better", "looser", "neutral"]
    detail: str


class PredictionResponse(BaseModel):
    probabilities: FitProbabilities
    predicted_label: Literal["small", "fit", "large"]
    risk_flag: Literal["low", "tight_risk", "loose_risk"]
    headline: str
    sizing_tip: str
    selected_size_num: float
    selected_size_label: str
    expected_size_num: float
    size_vs_expected: float
    bmi: float
    factors: list[ExplanationFactor]
    item_context: Optional[dict] = None


class SizeOptionEvaluation(BaseModel):
    label: str
    short: str
    letter: str
    size_num: float
    probabilities: FitProbabilities
    is_best: bool


class RecommendResponse(BaseModel):
    best_size: SizeOptionEvaluation
    expected_size_num: float
    sizes: list[SizeOptionEvaluation]


class SignupRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=60)
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=1, max_length=128)


class ProfilePayload(BaseModel):
    height_in: float = Field(..., ge=52, le=78)
    weight_lbs: float = Field(..., ge=75, le=350)
    bra_band: float = Field(..., ge=26, le=52)
    cup_size: str = Field(...)
    body_type: BodyType = Field("hourglass")
    usual_size_num: Optional[float] = Field(None, ge=0, le=58)
    category_group: CategoryGroup = Field("dress")
    unit_pref: Literal["imperial", "metric"] = Field("imperial")


class HistorySavePayload(BaseModel):
    item_id: Optional[str] = None
    item_name: Optional[str] = None
    category_group: CategoryGroup = Field("dress")
    selected_size_num: float = Field(..., ge=0, le=58)
    selected_size_label: str = Field(...)
    prob_small: float = Field(..., ge=0, le=1)
    prob_fit: float = Field(..., ge=0, le=1)
    prob_large: float = Field(..., ge=0, le=1)
    risk_flag: Literal["low", "tight_risk", "loose_risk"]
    headline: str = Field(...)

