"""Transparent time-series DO forecasting baseline for Dragon Aquaculture."""
from datetime import datetime
import numpy as np


def compute_do_forecast(feeds: list[dict], required_points: int = 6) -> dict:
    valid = [
        f for f in feeds
        if f.get("isValid") and f.get("timestamp") and f.get("dissolvedOxygen") is not None
    ]
    if len(valid) < required_points:
        return {
            "sufficientData": False,
            "validPointCount": len(valid),
            "message": "Insufficient historical data for reliable AI prediction.",
        }

    window = valid[-24:]
    origin = datetime.fromisoformat(window[0]["timestamp"].replace("Z", "+00:00"))
    x = np.array([(datetime.fromisoformat(r["timestamp"].replace("Z", "+00:00")) - origin).total_seconds() / 60.0 for r in window])
    y = np.array([float(r["dissolvedOxygen"]) for r in window])

    if x[-1] - x[0] < 0.25:
        return {"sufficientData": False, "validPointCount": len(valid), "message": "Insufficient time span."}

    slope, intercept = np.polyfit(x, y, 1)
    current_do = float(y[-1])

    def predict(dt_min: float) -> float:
        damped = dt_min / (1.0 + dt_min / 180.0)
        return round(float(np.clip(current_do + slope * damped, 0.2, 18.0)), 2)

    return {
        "sufficientData": True,
        "method": "linear_regression_damped",
        "currentDO": round(current_do, 2),
        "slopePerHour": round(float(slope * 60.0), 2),
        "do15m": predict(15),
        "do30m": predict(30),
        "do60m": predict(60),
        "validPointCount": len(valid),
    }
