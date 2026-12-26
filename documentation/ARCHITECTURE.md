# Architecture Overview

```
[ESP32 Field Node + DO/pH/Temp/Turbidity Probes + Local Relay]
                         │
                         ▼ (HTTP Write — local firmware only)
                [ThingSpeak Channel 3613220]
                         │
                         ▼ (Read-only HTTPS proxy)
        [Express server.ts / Optional FastAPI backend/]
           ├── /api/thingspeak/fetch   (validation & bounds filtering)
           ├── /api/advisor/analyze    (optional server-side Gemini synthesis)
           ├── /api/telegram/notify    (server-side Telegram relay)
           └── /api/config/status      (boolean env flags only)
                         │
                         ▼
         [React + TypeScript + Tailwind v4 Frontend]
           ├── Three.js 3D Pond & 3D ESP32 Hardware Prototype
           ├── Recharts Time-Series & Backtest Analytics
           ├── Transparent Linear Regression + Damped DO Forecasting
           ├── EN / తెలుగు / हिन्दी Multilingual Support
           └── Mobile Field Monitor View
```
