# Debari → Udaipur Train Tracker (MERN)

## Setup

1. Create MongoDB Atlas cluster and get `MONGODB_URI`.
2. Copy `.env.example` to `.env` in `server` and fill.
3. In `client`, copy `.env.example` and run (no Firebase needed).

### Run locally

```
cd server && npm install && npm run dev
cd ../client && npm install && npm run dev
```

Backend runs on `http://localhost:5000`
Frontend runs on `http://localhost:5173`

### API Endpoints

- `GET /status`
- `POST /subscribe` `{ token: string }`
- `POST /check` (manual health check)

### Deploy

Use Vercel (client + server) as recommended; set env vars in Vercel.
