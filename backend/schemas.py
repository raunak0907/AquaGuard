
from datetime import datetime
from typing import Optional, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    computed_field,
    model_validator,
)

from wqi_engine import calculate_wqi
from sensor_assessment import assess_sensor_parameters


class WQIPredictionInput(BaseModel):
    pH: float = Field(..., ge=0, le=14)
    TDS: float = Field(..., ge=0)


class WaterQualityInput(BaseModel):
    pH: float = Field(..., ge=0, le=14)
    TDS: float = Field(..., ge=0)
    Temperature: float

    Turbidity: Optional[float] = Field(default=None, ge=0)
    turbidity_voltage: Optional[float] = Field(default=None, ge=0)
    turbidity_status: Optional[Literal["CLEAR", "CLOUDY", "DIRTY"]] = None

    @model_validator(mode="after")
    def validate_turbidity_input(self):
        if self.Turbidity is not None:
            if self.turbidity_voltage is not None or self.turbidity_status is not None:
                raise ValueError(
                    "Provide either calibrated Turbidity in NTU or turbidity voltage and status, not both."
                )

        elif self.turbidity_voltage is None or self.turbidity_status is None:
            raise ValueError(
                "Provide calibrated Turbidity in NTU, or both turbidity_voltage and turbidity_status."
            )

        return self


class WaterReadingResponse(BaseModel):
    id: int
    ph: float
    tds: float
    turbidity: Optional[float]
    turbidity_voltage: Optional[float]
    turbidity_status: Optional[str]
    temperature: float

    anomaly_status: Optional[str]
    anomaly_score: Optional[float]
    bis_status: Optional[str]

    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @computed_field
    @property
    def sensor_assessment(self) -> dict:
        return assess_sensor_parameters(
            self.ph,
            self.tds,
            self.turbidity,
            self.temperature,
        )

    @computed_field
    @property
    def water_quality_index(self) -> dict:
        return calculate_wqi(
            self.ph,
            self.tds,
        )
