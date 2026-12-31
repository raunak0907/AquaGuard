
import math

WQI_WEIGHTS = {
    "pH": 0.5,
    "TDS": 0.5
}

IDEAL_VALUES = {
    "pH": 7.0,
    "TDS": 0.0
}

LIMITS = {
    "pH": {
        "lower": 6.5,
        "upper": 8.5
    },
    "TDS": {
        "acceptable": 500.0
    }
}

WQI_CLASSES = [
    (25, "Excellent"),
    (50, "Good"),
    (75, "Poor"),
    (100, "Very poor")
]


def classify_wqi(wqi):
    for upper_limit, category in WQI_CLASSES:
        if wqi <= upper_limit:
            return category

    return "Unsuitable"


def calculate_wqi(ph, tds):
    try:
        ph = float(ph)
        tds = float(tds)
    except (TypeError, ValueError):
        raise ValueError("pH and TDS must be numeric.")

    if not math.isfinite(ph) or not math.isfinite(tds):
        raise ValueError("WQI readings must be finite numbers.")

    if not 0 <= ph <= 14:
        raise ValueError("pH must be between 0 and 14.")

    if tds < 0:
        raise ValueError("TDS cannot be negative.")

    if ph < IDEAL_VALUES["pH"]:
        ph_rating = (
            (IDEAL_VALUES["pH"] - ph)
            / (IDEAL_VALUES["pH"] - LIMITS["pH"]["lower"])
        ) * 100
    else:
        ph_rating = (
            (ph - IDEAL_VALUES["pH"])
            / (LIMITS["pH"]["upper"] - IDEAL_VALUES["pH"])
        ) * 100

    tds_rating = (
        tds / LIMITS["TDS"]["acceptable"]
    ) * 100

    wqi = (
        WQI_WEIGHTS["pH"] * ph_rating
        + WQI_WEIGHTS["TDS"] * tds_rating
    )

    return {
        "value": round(wqi, 2),
        "classification": classify_wqi(wqi),
        "method": "Two-Parameter Weighted Arithmetic WQI",
        "parameters_used": ["pH", "TDS"],
        "parameters_excluded": ["Temperature", "Turbidity"],
        "parameter_ratings": {
            "pH": round(ph_rating, 2),
            "TDS": round(tds_rating, 2)
        },
        "parameter_weights": WQI_WEIGHTS,
        "limitations": [
            "Custom indicative index based on pH and TDS only.",
            "Does not assess microbiological contamination.",
            "Does not evaluate unmeasured chemical contaminants.",
            "Cannot independently certify drinking-water safety."
        ]
    }
