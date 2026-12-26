"""Threshold-based alert engine and optional server-side Telegram dispatch."""
import os
import httpx


def evaluate_alerts(feeds: list[dict], do_warn: float = 5.0, do_critical: float = 4.0) -> list[dict]:
    valid = [f for f in feeds if f.get("isValid")]
    if not valid:
        return [{"category": "sensor_disconnected", "severity": "warning", "message": "No valid sensor readings."}]

    latest = valid[-1]
    alerts = []
    do_val = latest.get("dissolvedOxygen")
    if do_val is not None and do_val < do_critical:
        alerts.append({
            "category": "low_do",
            "severity": "critical",
            "message": f"Critical low DO: {do_val:.2f} mg/L (< {do_critical} mg/L).",
        })
    elif do_val is not None and do_val < do_warn:
        alerts.append({
            "category": "low_do",
            "severity": "warning",
            "message": f"Low DO warning: {do_val:.2f} mg/L (< {do_warn} mg/L).",
        })
    return alerts


async def send_telegram_alert(message: str) -> bool:
    token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    chat_id = os.getenv("TELEGRAM_CHAT_ID", "").strip()
    if not token or not chat_id:
        return False
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    async with httpx.AsyncClient(timeout=8.0) as client:
        r = await client.post(url, json={"chat_id": chat_id, "text": f"DRAGON AQUACULTURE\n{message}"})
        return r.status_code == 200
