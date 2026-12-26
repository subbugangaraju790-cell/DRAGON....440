"""ThingSpeak read-only client with strict physical-bounds validation."""
import re
import httpx


def _parse_float(raw, min_val: float, max_val: float):
    if raw is None or str(raw).strip() == "":
        return None
    try:
        v = float(raw)
        return round(v, 3) if min_val <= v <= max_val else None
    except ValueError:
        return None


def _parse_bool(raw):
    if raw is None:
        return None
    s = str(raw).strip().lower()
    if s in ("1", "on", "true"):
        return True
    if s in ("0", "off", "false"):
        return False
    return None


async def fetch_thingspeak_channel(channel_id: str, read_api_key: str | None, results: int = 100):
    if not re.fullmatch(r"\d{1,12}", str(channel_id)):
        raise ValueError("Channel ID must contain digits only.")

    params = {"results": results}
    if read_api_key:
        params["api_key"] = read_api_key.strip()

    url = f"https://api.thingspeak.com/channels/{channel_id}/feeds.json"
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(url, params=params)
        resp.raise_for_status()
        payload = resp.json()

    feeds = []
    for idx, f in enumerate(payload.get("feeds", [])):
        do_val = _parse_float(f.get("field1"), 0.0, 25.0)
        ph_val = _parse_float(f.get("field2"), 0.0, 14.0)
        temp_val = _parse_float(f.get("field3"), -2.0, 55.0)
        turb_val = _parse_float(f.get("field4"), 0.0, 2000.0)
        aer = _parse_bool(f.get("field5"))
        feeds.append({
            "entryId": f.get("entry_id", idx + 1),
            "timestamp": f.get("created_at"),
            "dissolvedOxygen": do_val,
            "ph": ph_val,
            "temperature": temp_val,
            "turbidity": turb_val,
            "aeratorOn": aer,
            "isValid": f.get("created_at") is not None and any(x is not None for x in (do_val, ph_val, temp_val, turb_val)),
        })

    return {"channel": payload.get("channel", {}), "feeds": feeds}
