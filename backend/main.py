"""Reference FastAPI backend for Dragon Aquaculture (standalone Python deployment)."""
import os
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from thingspeak import fetch_thingspeak_channel
from prediction import compute_do_forecast
from alerts import evaluate_alerts

app = FastAPI(title="Dragon Aquaculture API", version="1.0.0")


class FetchRequest(BaseModel):
    channel_id: str = os.getenv("THINGSPEAK_CHANNEL_ID", "3613220")
    read_api_key: str | None = None
    results: int = 100


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "dragon-aquaculture-fastapi"}


@app.post("/api/thingspeak/fetch")
async def get_thingspeak_data(body: FetchRequest):
    try:
        data = await fetch_thingspeak_channel(
            channel_id=body.channel_id,
            read_api_key=body.read_api_key or os.getenv("THINGSPEAK_READ_API_KEY"),
            results=min(max(body.results, 1), 8000),
        )
        data["forecast"] = compute_do_forecast(data["feeds"])
        data["alerts"] = evaluate_alerts(data["feeds"])
        return data
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"ThingSpeak error: {exc}")
