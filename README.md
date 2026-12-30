# BugBoard — Track · Fix · Verify

A full-stack bug-tracking web application for software teams, built by **Aryan Upadhyay**.
Testers report bugs, developers fix them with proof, and testers verify the fix before a bug can close.

> **Live demo:** https://bugboard-mu.vercel.app — use a one-click demo login below.

![Stack](https://img.shields.io/badge/React-Vite-61dafb) ![Stack](https://img.shields.io/badge/Node-Express-68a063) ![Stack](https://img.shields.io/badge/MongoDB-Atlas-47a248) ![Tests](https://img.shields.io/badge/tests-39%20passing-brightgreen)

## Why BugBoard?

Sending a code link on chat works for one bug between two people. It breaks down with
2 projects, 5 developers, 3 testers and 50 bugs: critical bugs get buried, nobody knows
who is fixing what, duplicates get filed, and there is no record of verification.
BugBoard keeps every bug's owner, severity, status, due date and full history in one place,
with rules a chat thread cannot enforce:

- **Fix Proof is mandatory** — a bug cannot move to *Resolved* without a fix summary **and** a commit/PR link.
- **No self-verification** — the developer who fixed a bug cannot verify/close it; a tester or admin must.
- **Duplicate warning** — filing a bug with a similar title warns you before creating a duplicate.
- **Code Context** — every bug can carry its repository link, affected file, branch and error log,
  so a developer goes from report to code in one click.
- **Overdue tracking** — past-due bugs are flagged on the board and counted on the dashboard.

## Features

- **Auth & roles** — register/login with bcrypt-hashed passwords and JWT; roles: `admin`, `developer`, `tester`.
  One-click demo login for each role (seeded sample data, clearly labelled).
- **Projects** — create/edit/delete projects, add/remove members by email; only members can see project data.
- **Bugs** — sequential keys (`BUG-101`), severity, priority, labels, assignee, due date,
  steps to reproduce, expected vs actual result, Code Context, comments, full activity history.
- **Workflow state machine** (enforced on the backend):
  `Open → In Progress → Resolved → Verified/Closed`, with `Reopen` back to `Open`.
  Invalid jumps are rejected with a clear error.
- **Search, filters, sort, pagination** — by keyword, status, severity, assignee, project, "mine";
  sort by priority, newest, or due date.
- **Dashboard** — Open Critical / In Progress / Resolved this week / Overdue KPIs,
  severity and status charts, recent activity, my assigned bugs, average resolution time.
- **Kanban board** — drag-and-drop on desktop, status dropdown on mobile; invalid moves are
  rejected by the backend and shown as an error toast.
- **Security** — helmet headers, CORS allow-list from env, rate limiting on auth routes,
  central error handling, server-side validation on every input.

## Architecture

```mermaid
flowchart LR
    U[Admin / Developer / Tester] -->|browser| FE[React + Vite<br/>Vercel]
    FE -->|REST API + JWT| BE[Node.js + Express<br/>Vercel Serverless Function]
    BE -->|Mongoose| DB[(MongoDB Atlas)]
    GH[GitHub] -->|push| CI[GitHub Actions<br/>tests + build]
    GH -->|auto deploy| FE
    GH -->|auto deploy| BE
```

```
User ──► React frontend (Vercel) ──REST + JWT──► Express API (Vercel Function) ──Mongoose──► MongoDB Atlas
              ▲                                        ▲
              └──────────── GitHub push ──► GitHub Actions (tests) ──► auto deploy
```

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, React Router, plain CSS design system (no UI library), custom SVG/CSS charts |
| Backend | Node.js, Express, Mongoose, JWT, bcryptjs, helmet, express-rate-limit |
| Database | MongoDB (Atlas M0 free tier in production) |
| Tests | Jest + Supertest + mongodb-memory-server (39 tests) |
| CI/CD | GitHub Actions (tests + build on every push), Vercel auto-deploy |
| Hosting (free) | Vercel Hobby (frontend + serverless API), MongoDB Atlas M0 (database) |

## Folder structure

```
bugboard/
├── api/index.js             # Vercel serverless entry point for the Express API
├── client/                  # React frontend
│   ├── src/
│   │   ├── api/             # API client (attaches JWT, handles 401)
│   │   ├── components/      # Layout, BugDrawer, BugFormModal, Charts, UI kit
│   │   ├── context/         # AuthContext, ToastContext
│   │   ├── pages/           # Dashboard, Board, MyBugs, Projects, Team, Activity, Auth
│   │   └── utils/           # format helpers, workflow mirror
│   └── vercel.json          # SPA rewrites for Vercel
├── server/                  # Express backend
│   ├── src/
│   │   ├── config/          # database connection
│   │   ├── controllers/     # request handling per resource
│   │   ├── middleware/      # JWT auth, central error handler
│   │   ├── models/          # User, Project, Bug, Comment, ActivityLog, Counter
│   │   ├── routes/          # /api route definitions
│   │   ├── utils/           # workflow state machine, duplicate detection, validators
│   │   └── seed.js          # demo accounts + sample data (idempotent)
│   └── tests/               # Jest + Supertest (workflow, duplicate, full API)
├── docs/CODE_GUIDE.md       # file-by-file explanation + interview Q&A
├── vercel.json              # Vercel build, API and SPA rewrites
├── render.yaml              # optional Render blueprint for a long-lived backend
└── .github/workflows/ci.yml # CI: backend tests + frontend build
```

## Run locally

Prerequisites: Node.js 18+ and a MongoDB connection string
(free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, or local MongoDB).

**Backend** (terminal 1):

```bash
cd server
cp .env.example .env     # fill MONGODB_URI and JWT_SECRET
npm install
npm run seed             # demo accounts + sample data (safe to re-run)
npm run dev              # API on http://localhost:5000/api
```

**Frontend** (terminal 2):

```bash
cd client
npm install
npm run dev              # app on http://localhost:5173 (proxies /api to :5000)
```

Open http://localhost:5173 and use a one-click demo login, or register your own account.

### Demo accounts (sample data)

| Role | Email | Password |
|---|---|---|
| Admin | admin@bugboard.demo | Demo@123 |
| Developer | developer@bugboard.demo | Demo@123 |
| Tester | tester@bugboard.demo | Demo@123 |

## Environment variables

**Backend** (`server/.env`):

| Variable | Purpose |
|---|---|
| `PORT` | API port for the long-lived local/Render server (default 5000; not used by Vercel Functions) |
| `MONGODB_URI` | MongoDB connection string (Atlas in production) |
| `JWT_SECRET` | Long random string used to sign login tokens |
| `CLIENT_URL` | Allowed frontend origin(s) for CORS, comma-separated |
| `NODE_ENV` | `development` or `production` |
| `SEED_SECRET` | Temporary secret for the one-time protected seed endpoint; remove after seeding and redeploy |

**Frontend** (`client/.env`):

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend API base URL, e.g. `https://your-api.example.com/api`. Leave unset locally to use the Vite proxy. |

Real secrets are never committed — `.env` files are gitignored; only `.env.example` placeholders are in the repo.

## API overview

All endpoints are under `/api`. Protected routes need `Authorization: Bearer <token>`.
Errors return `{ "message": "..." }` with a proper HTTP status code.

| Method | Endpoint | What it does |
|---|---|---|
| POST | `/auth/register` | Create account, returns token + user |
| POST | `/auth/login` | Login, returns token + user |
| POST | `/auth/demo` | One-click demo login; first use on a fresh DB seeds sample data |
| GET | `/auth/me` | Current user from token |
| GET/POST | `/projects` | List my projects / create project |
| GET/PUT/DELETE | `/projects/:id` | Project detail / edit / delete (owner or admin) |
| POST | `/projects/:id/members` | Add member by email |
| DELETE | `/projects/:id/members/:userId` | Remove member |
| GET | `/bugs` | List bugs: `search, status, severity, assignee, project, mine, sort, page, limit` |
| POST | `/bugs` | Create bug (409 `DUPLICATE_WARNING` if a similar bug exists) |
| GET/PUT | `/bugs/:id` | Bug detail with comments + activity / edit bug |
| PATCH | `/bugs/:id/status` | Move bug through the workflow (rules enforced) |
| POST | `/bugs/:id/comments` | Add a comment |
| GET | `/dashboard` | KPIs, breakdowns, recent activity, my bugs, avg resolution time |
| GET | `/users` | Team list (for assignee picker) |
| GET | `/activity` | Activity feed across my projects |
| GET | `/health` | Health check |

## Workflow rules

```
Open ──► In Progress ──► Resolved ──► Verified / Closed
  ▲            │              │               │
  └────────────┴── Reopen ────┴───────────────┘
```

- `Open → In Progress`: assignee, developer or admin.
- `In Progress → Resolved`: developer/admin only, and **fix summary + commit URL are mandatory**.
- `Resolved → Verified`: tester/admin only, and **never the person who fixed it**.
- `Reopen` (from Resolved/Verified → Open): tester/admin, when verification fails.
- Every create, status change, assignment and comment is written to the activity log.

## Tests

```bash
cd server && npm test
```

39 tests across 5 suites (workflow state machine, duplicate detection, full API integration
against an in-memory MongoDB — no Atlas account needed). They cover auth, demo login,
project membership rules, duplicate warning, invalid transitions, Fix Proof enforcement,
self-verification blocking, search/filter/pagination, dashboard numbers and access control.

## Deployment (free tier)

Production uses one Vercel project for both the React frontend and the Express
API. The API runs as a Vercel Serverless Function through `api/index.js`, while
MongoDB Atlas stores the data. This avoids a separate backend host and keeps
the demo on free tiers without a payment card.

1. **Database — MongoDB Atlas:** create a free M0 cluster, a database user,
   allow network access, and copy the connection string.
2. **Frontend + API — Vercel:** import this repository with the repository root
   as the Root Directory. `vercel.json` installs the API dependencies, builds
   `client/`, serves `client/dist`, rewrites `/api/*` to the Express function,
   and rewrites other routes to the React app.
3. **Environment variables on Vercel:** set `MONGODB_URI`, `JWT_SECRET`,
   `NODE_ENV=production`, and `CLIENT_URL` set to the final Vercel origin.
   `VITE_API_URL` is not needed because the frontend calls same-origin `/api`.
4. **Demo data:** on a fresh database, the first one-click demo login creates
   the 3 demo users, 2 sample projects and 12 sample bugs automatically.
   Later demo logins reuse that data. A protected `POST /api/admin/seed`
   endpoint is also available only while a temporary `SEED_SECRET` is set;
   remove that variable after any manual seed so the route returns 404.
5. **CI:** GitHub Actions runs backend tests and the frontend build on every
   push to `main`.

The Express app can still run as a normal long-lived Node server locally with
`cd server && npm start`. `render.yaml` is kept only as an optional alternative
deployment configuration; it is not required for the live Vercel deployment.

## Design

"Midnight Ops Console" — dark navy-black UI, one signal-amber accent, a fixed severity
colour system (Critical red, High amber, Medium violet, Resolved green), monospace bug keys,
rounded cards and subtle motion with `prefers-reduced-motion` support. Fully responsive
with a mobile bottom navigation. Plain CSS design system — no UI library.

## License

Personal portfolio project by Aryan Upadhyay.
