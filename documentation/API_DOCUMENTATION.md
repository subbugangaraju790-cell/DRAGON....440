# API Documentation

## `GET /api/health`
Returns server status and ISO timestamp.

## `GET /api/config/status`
Returns boolean availability flags (`hasServerThingSpeakKey`, `hasTelegram`, `hasGemini`) without exposing any secret values.

## `POST /api/thingspeak/fetch`
Request body:
```json
{
  "channelId": "3613220",
  "readApiKey": "OPTIONAL_READ_KEY",
  "results": 100
}
```
Proxies read-only request to `https://api.thingspeak.com/channels/{channelId}/feeds.json`, validates physical bounds on Fields 1–5, flags faults, and returns normalized feeds.

## `POST /api/advisor/analyze`
Generates multilingual (EN / TE / HI) aquaculture water-quality analysis via server-side Gemini Interactions API (`gemini-helium`).

## `POST /api/telegram/notify`
Dispatches an alert message to Telegram using strictly server-side `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.
