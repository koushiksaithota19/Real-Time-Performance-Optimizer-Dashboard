# Real-Time Performance Optimizer Dashboard

A full-stack dashboard for monitoring Core Web Vitals in real time, comparing before/after audits, and receiving automated optimization suggestions.

## Features

- Real-time browser monitoring for LCP, CLS, and FID
- Lighthouse audit engine via backend Express service
- WebSocket live feed for backend events
- Before vs after performance comparison
- Historical audit trend chart
- Tailwind CSS visuals with Chart.js graphs

## Folder structure

- `frontend/` – Next.js + Tailwind app
- `backend/` – Express + Lighthouse audit server

## Run locally

1. Install dependencies at the workspace root:

```bash
npm install
```

2. Start both services:

```bash
npm run dev
```

3. Open the frontend at `http://localhost:3000`

## Notes

- Backend uses Chrome Launcher and Lighthouse. Ensure Chrome is installed and available in `PATH`.
- The frontend connects to `http://localhost:4000/api/audit` and `ws://localhost:4000/live`.

## Chrome extension

A lightweight Chrome extension is available in `chrome-extension/`.

1. Run the backend service: `npm run dev:backend`.
2. Open `chrome://extensions` in Chrome.
3. Enable Developer mode.
4. Load unpacked extension and select `chrome-extension/`.
5. Use the popup to audit the current active tab instantly.
