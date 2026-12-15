# Jalsa Radio

Web player for the Jalsa Nigeria live radio. Audio goes from OBS to a Stream (getstream.io) livestream; this Next.js app plays it in the browser.

- `src/components/radio-app.tsx`: the player (client component)
- `src/app/api/stream-token/route.ts`: issues each listener a short-lived viewer token, scoped to the one livestream call
- `src/lib/listener-id.ts`: per-browser listener id and token fetch

## Run locally

```bash
cp .env.example .env.local   # fill in the Stream values
npm install
npm run dev
```

## Deploy

Vercel, framework preset **Next.js**. Set the variables from `.env.example` in Project → Settings → Environment Variables.
