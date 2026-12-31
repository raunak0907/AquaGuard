
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import desc

from database import engine, get_db
from models import Base, WaterReading
from schemas import (
    WaterQualityInput,
    WaterReadingResponse,
    WQIPredictionInput,
)
from ml_engine import predict_wqi


BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent

WQI_DATASET_PATH = (
    PROJECT_ROOT / "odisha_water_quality_1000_with_wqi.csv"
)


Base.metadata.create_all(bind=engine)


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield


app = FastAPI(
    title="AquaGuard API",
    description="IoT Water Quality Monitoring and WQI Prediction API",
    version="2.1.0",
    lifespan=lifespan
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://10.133.86.128:3000",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "AquaGuard API is running",
        "status": "online"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "database": "connected",
        "models": {
            "wqi_model": "loaded",
            "algorithm": "Random Forest Regressor",
            "features": ["pH", "TDS"]
        }
    }


@app.get("/device/status")
def get_device_status(db: Session = Depends(get_db)):
    latest = (
        db.query(WaterReading)
        .order_by(desc(WaterReading.created_at))
        .first()
    )

    if latest is None:
        return {
            "success": True,
            "device": {
                "connected": False,
                "status": "disconnected",
                "port": "Wi-Fi/HTTP",
                "last_seen": None,
                "last_message": None,
                "device_info": None,
                "error": "No sensor readings received"
            }
        }

    last_seen = latest.created_at

    if last_seen.tzinfo is None:
        elapsed = (
            datetime.utcnow() - last_seen
        ).total_seconds()
    else:
        elapsed = (
            datetime.now(timezone.utc) -
            last_seen.astimezone(timezone.utc)
        ).total_seconds()

    connected = 0 <= elapsed <= 30

    return {
        "success": True,
        "device": {
            "connected": connected,
            "status": "online" if connected else "offline",
            "port": "Wi-Fi/HTTP",
            "last_seen": latest.created_at.isoformat(),
            "last_message": {
                "pH": latest.ph,
                "TDS": latest.tds,
                "Temperature": latest.temperature,
                "turbidity_voltage": latest.turbidity_voltage,
                "turbidity_status": latest.turbidity_status
            },
            "device_info": None,
            "error": None if connected else "No recent sensor readings"
        }
    }


@app.post("/wqi/predict")
@app.post("/predict")
def predict(data: WQIPredictionInput):
    try:
        result = predict_wqi(
            ph=data.pH,
            tds=data.TDS
        )

        return {
            "success": True,
            "result": result
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc)
        )

    except Exception as exc:
        print("WQI prediction error:", repr(exc))
        raise HTTPException(
            status_code=500,
            detail="WQI prediction failed"
        )


@app.get("/wqi/baseline")
def get_wqi_baseline():
    try:
        if not WQI_DATASET_PATH.exists():
            raise HTTPException(
                status_code=404,
                detail="Historical WQI dataset not found"
            )

        df = pd.read_csv(WQI_DATASET_PATH)

        required_columns = [
            "pH",
            "TDS",
            "Turbidity",
            "Temperature",
            "WQI",
            "WQI_Category"
        ]

        missing_columns = [
            column
            for column in required_columns
            if column not in df.columns
        ]

        if missing_columns:
            raise HTTPException(
                status_code=500,
                detail=f"Missing dataset columns: {missing_columns}"
            )

        if df.empty:
            raise HTTPException(
                status_code=500,
                detail="Historical WQI dataset is empty"
            )

        numeric_columns = [
            "pH",
            "TDS",
            "Turbidity",
            "Temperature",
            "WQI"
        ]

        for column in numeric_columns:
            df[column] = pd.to_numeric(
                df[column],
                errors="coerce"
            )

        if df[required_columns].isnull().any().any():
            raise HTTPException(
                status_code=500,
                detail="Historical dataset contains missing or invalid values"
            )

        category_counts = {
            str(category): int(count)
            for category, count in
            df["WQI_Category"].value_counts().items()
        }

        records = df[required_columns].to_dict(
            orient="records"
        )

        return {
            "success": True,
            "source": "Generated historical training dataset",
            "total_records": len(df),
            "statistics": {
                "average_wqi": round(
                    float(df["WQI"].mean()), 2
                ),
                "minimum_wqi": round(
                    float(df["WQI"].min()), 2
                ),
                "maximum_wqi": round(
                    float(df["WQI"].max()), 2
                )
            },
            "category_distribution": category_counts,
            "records": records
        }

    except HTTPException:
        raise

    except Exception as exc:
        print("Historical WQI error:", repr(exc))
        raise HTTPException(
            status_code=500,
            detail="Failed to load historical WQI dataset"
        )


@app.post(
    "/readings",
    response_model=WaterReadingResponse
)
def create_reading(
    data: WaterQualityInput,
    db: Session = Depends(get_db)
):
    try:
        reading = WaterReading(
            ph=data.pH,
            tds=data.TDS,
            turbidity=data.Turbidity,
            turbidity_voltage=data.turbidity_voltage,
            turbidity_status=data.turbidity_status,
            temperature=data.Temperature,
            anomaly_status=None,
            anomaly_score=None,
            bis_status=None
        )

        db.add(reading)
        db.commit()
        db.refresh(reading)

        return reading

    except ValueError as exc:
        db.rollback()
        raise HTTPException(
            status_code=422,
            detail=str(exc)
        )

    except Exception as exc:
        db.rollback()
        print("Reading save error:", repr(exc))

        raise HTTPException(
            status_code=500,
            detail="Failed to save reading"
        )


@app.get(
    "/readings",
    response_model=list[WaterReadingResponse]
)
def get_readings(
    limit: int = 100,
    db: Session = Depends(get_db)
):
    if not 1 <= limit <= 1000:
        raise HTTPException(
            status_code=400,
            detail="Limit must be between 1 and 1000"
        )

    return (
        db.query(WaterReading)
        .order_by(desc(WaterReading.created_at))
        .limit(limit)
        .all()
    )


@app.get(
    "/readings/{reading_id}",
    response_model=WaterReadingResponse
)
def get_reading(
    reading_id: int,
    db: Session = Depends(get_db)
):
    reading = (
        db.query(WaterReading)
        .filter(WaterReading.id == reading_id)
        .first()
    )

    if not reading:
        raise HTTPException(
            status_code=404,
            detail="Reading not found"
        )

    return reading
