# BugBoard Server

Node.js + Express + MongoDB (Mongoose) API for BugBoard.

## Run locally
1. `cp .env.example .env` and fill in `MONGODB_URI` (MongoDB Atlas) and `JWT_SECRET`.
2. `npm install`
3. `npm run seed` — creates demo accounts and sample data (safe to re-run).
4. `npm run dev` — API on `http://localhost:5000/api`, health at `/api/health`.

## Demo accounts (after seed)
- admin@bugboard.demo / Demo@123
- developer@bugboard.demo / Demo@123
- tester@bugboard.demo / Demo@123

## Tests
`npm test` — Jest + Supertest + mongodb-memory-server (no Atlas needed).

## Key design points (for presentation)
- `src/utils/workflow.js` — the bug status state machine and role rules.
- `src/utils/duplicate.js` — duplicate-title detection by keyword overlap.
- `src/models/Counter.js` — atomic counter giving sequential keys like BUG-101.
- Resolving a bug requires fix proof (summary + commit URL); the developer
  who fixed a bug cannot verify their own fix — a tester or admin must.
