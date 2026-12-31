
from pathlib import Path
import joblib
import numpy as np
import pandas as pd

from sensor_assessment import assess_sensor_parameters
from wqi_engine import calculate_wqi, classify_wqi

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent

WQI_MODEL_PATH = BASE_DIR / "models" / "aquaguard_wqi_model.pkl"
LEGACY_MODEL_DIR = PROJECT_ROOT / "models"

wqi_artifact = joblib.load(WQI_MODEL_PATH)
wqi_model = wqi_artifact["model"]
WQI_FEATURES = wqi_artifact["features"]

isolation_model = joblib.load(
    LEGACY_MODEL_DIR / "isolation_forest.pkl"
)
scaler = joblib.load(
    LEGACY_MODEL_DIR / "water_scaler.pkl"
)
rf_model = joblib.load(
    LEGACY_MODEL_DIR / "water_quality_rf.pkl"
)

LEGACY_FEATURES = ["pH", "TDS", "Turbidity", "Temperature"]


def predict_wqi(ph, tds):
    try:
        ph = float(ph)
        tds = float(tds)
    except (TypeError, ValueError):
        raise ValueError("pH and TDS must be numeric.")

    if not np.isfinite([ph, tds]).all():
        raise ValueError("pH and TDS must be finite numbers.")

    if not 0 <= ph <= 14:
        raise ValueError("pH must be between 0 and 14.")

    if tds < 0:
        raise ValueError("TDS cannot be negative.")

    sample = pd.DataFrame(
        [[ph, tds]],
        columns=WQI_FEATURES
    )

    predicted_wqi = float(wqi_model.predict(sample)[0])
    reference_wqi = calculate_wqi(ph, tds)

    return {
        "predicted_wqi": round(predicted_wqi, 2),
        "predicted_classification": classify_wqi(predicted_wqi),
        "reference_wqi": reference_wqi["value"],
        "reference_classification": reference_wqi["classification"],
        "model": "Random Forest Regressor",
        "parameters_used": ["pH", "TDS"]
    }


def predict_water_quality(ph, tds, turbidity, temperature):
    values = [ph, tds, turbidity, temperature]

    try:
        values = [float(value) for value in values]
    except (TypeError, ValueError):
        raise ValueError("All sensor readings must be numeric.")

    if not np.isfinite(values).all():
        raise ValueError("Sensor readings must be finite numbers.")

    if not 0 <= values[0] <= 14:
        raise ValueError("pH must be between 0 and 14.")

    if min(values[1], values[2]) < 0:
        raise ValueError("TDS and turbidity cannot be negative.")

    sample = pd.DataFrame(
        [values],
        columns=LEGACY_FEATURES
    )

    scaled_sample = scaler.transform(sample)

    anomaly_prediction = isolation_model.predict(scaled_sample)[0]
    anomaly_score = isolation_model.decision_function(scaled_sample)[0]
    bis_prediction = rf_model.predict(sample)[0]

    sensor_assessment = assess_sensor_parameters(*values)

    return {
        "readings": {
            "pH": values[0],
            "TDS": values[1],
            "Turbidity": values[2],
            "Temperature": values[3]
        },
        "sensor_assessment": sensor_assessment,
        "anomaly_detection": {
            "prediction": int(anomaly_prediction),
            "status": "Anomaly" if anomaly_prediction == -1 else "Normal",
            "decision_score": round(float(anomaly_score), 6)
        },
        "bis_compliance": {
            "prediction": int(bis_prediction),
            "status": (
                "Exceeds BIS limits"
                if bis_prediction == 1
                else "Within checked BIS limits"
            )
        }
    }
