# BugBoard — Frontend (client)

React + Vite single-page app. Plain CSS design system ("Midnight Ops Console"),
no Tailwind, no UI library, no chart library (CSS bars + SVG donut).

## Run locally

```bash
npm install
npm run dev     # Vite dev server; /api is proxied to http://localhost:5000
npm run build   # production build into dist/
npm run preview # preview the production build
```

## Environment

- `VITE_API_URL` — base URL of the backend API including `/api`
  (see `.env.example`). Leave unset locally to use the Vite proxy.
  On Vercel, set it to the deployed backend URL.
- `vercel.json` rewrites every route to `/index.html` so React Router
  deep links (e.g. `/board`) work in production.

## Structure

- `src/api/client.js` — every API call, JWT header, 401 handling
- `src/context/` — AuthContext (token + user in localStorage), ToastContext
- `src/utils/workflow.js` — status labels + valid transitions (mirrors backend)
- `src/components/` — Layout shell, BugDrawer, BugFormModal, FixProofModal, charts, shared UI
- `src/pages/` — Dashboard, Board (Kanban), My Bugs, Projects, Team, Activity, Login/Register, 404
