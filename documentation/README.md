# Dragon Aquaculture

**MONITOR. PREDICT. PROTECT.**

AI-Based Smart Aquaculture Monitoring System with Automatic Aerator Control.

## Running Locally (Full-Stack Node + React + Express)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env` (see `.env.example`):
   - `THINGSPEAK_CHANNEL_ID=3613220`
   - `THINGSPEAK_READ_API_KEY=` (optional if channel is public; read-only key only)
   - `GEMINI_API_KEY=` (optional, server-side AI Pond Advisor synthesis)
   - `TELEGRAM_BOT_TOKEN=` & `TELEGRAM_CHAT_ID=` (optional, server-side alerts)
3. Start development server on port 3000:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```

## ThingSpeak Channel Field Mapping

| Field | Sensor | Valid Bounds |
|---|---|---|
| Field 1 | Dissolved Oxygen (mg/L) | 0–25 mg/L |
| Field 2 | pH | 0–14 |
| Field 3 | Temperature (°C) | -2–55 °C |
| Field 4 | Turbidity (NTU) | 0–2000 NTU |
| Field 5 | Aerator Status | 0 (OFF) / 1 (ON) |

## Simulation & Safety Notes
- **Pond 01** connects to live ThingSpeak channel `3613220` via the server proxy `/api/thingspeak/fetch`.
- **Ponds 02–04** are explicitly labeled `DEMO DATA` and never mixed with real telemetry.
- Physical aerator relay control is managed locally on the ESP32 controller. Web controls run strictly in Simulation Mode.
