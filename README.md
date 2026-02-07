# OneCall Clinic Desk

Minimal clinic token queue for receptionists. Replaces Google Sheet–based token management.

## Stack

- **Frontend:** React, Vite, Tailwind
- **Backend:** Node.js, Express
- **DB:** SQLite (file: `server/clinic.db`)

## Run

```bash
# Backend
cd server && npm install && npm run dev

# Frontend (new terminal)
cd client && npm install && npm run dev
```

- App: http://localhost:5173  
- API: http://localhost:3001

## DB Schema

- **tokens:** `id, date, token_number, patient_name, mobile, visit_type, status (waiting|called|skipped|completed), created_at`
- **sms_logs:** `id, token_id, event_type (created|nearing), mobile, payload, success, created_at`

Tokens are sequential per day; date = `YYYY-MM-DD`. SMS is abstracted in `server/sms.js` (logs only; replace with real provider later).

**WhatsApp (add-on):** `server/whatsapp.service.js` — Puppeteer + WhatsApp Web. First run: QR shown in terminal; scan with phone. Session stored in `server/.whatsapp-session`. Call `sendWhatsAppMessage(phone, message)` from backend (phone e.g. `91XXXXXXXXXX`). Install: `cd server && npm install`.

## API

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/tokens | Create token (body: patientName, mobile, visitType) |
| GET | /api/tokens | List today’s queue |
| POST | /api/tokens/call-next | Mark next waiting as “called”; sends nearing SMS to N-2 |
| POST | /api/tokens/:id/skip | Set status skipped |
| POST | /api/tokens/:id/complete | Set status completed |
