# ተራ - Tera by Easymaz (UI)

Frontend for ተራ - Tera by Easymaz, a queue and appointment management platform with customer booking, staff queues, provider dashboards, and admin tools.

**ተራ (Tera)** means "turn/queue" in Amharic - skip the line, book your spot online!

## Stack
- React + TypeScript
- Vite
- Tailwind CSS
- i18n (English + Amharic)

## Quick Start
```bash
npm install
npm run dev
```

## Environment
Create a `.env` file if needed (optional defaults exist):
```
VITE_API_URL=http://localhost:5000/api
VITE_TELEBIRR_NAME=Easymaz
VITE_TELEBIRR_PHONE=09...
VITE_PROVIDER_SUBSCRIPTION_FLAT=1200
VITE_BOOKING_FEE=15
VITE_NO_SHOW_FEE=25
VITE_CURRENCY_LABEL=Br
```

## Pages
- Customer: `/book`, `/status`, `/wallet`
- Staff: `/staff`
- Provider: `/provider`
- Admin: `/admin`
- Public queue display: `/display/:slug`

## Notes
- The UI expects the backend API at `VITE_API_URL`.
- For kiosk displays, append `?kiosk=1` to `/display/:slug`.
