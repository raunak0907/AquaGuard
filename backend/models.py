
from sqlalchemy import Column, Integer, Float, String, DateTime
from sqlalchemy.sql import func
from database import Base


class WaterReading(Base):
    __tablename__ = "water_readings"

    id = Column(Integer, primary_key=True, index=True)
    ph = Column(Float, nullable=False)
    tds = Column(Float, nullable=False)

    turbidity = Column(Float, nullable=True)
    turbidity_voltage = Column(Float, nullable=True)
    turbidity_status = Column(String(20), nullable=True)

    temperature = Column(Float, nullable=False)

    anomaly_status = Column(String(30), nullable=True)
    anomaly_score = Column(Float, nullable=True)
    bis_status = Column(String(50), nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )
