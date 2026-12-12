# Postdesk

Postdesk is a web app where a business drafts social media posts with AI, reviews them, and publishes them. A reviewer edits and approves each draft before it can go to **Facebook** or **Instagram**. Publishing runs as background jobs that retry on failure and never publish the same post twice.

> **Publishing uses a mock provider.** No real Facebook or Instagram API is called. The mock fails about 25% of attempts on purpose (`MOCK_FAILURE_RATE`), so retries and failures show up during a demo.

- **Live app:** _add Render URL_
- **Demo video:** _add link_
- **Demo login:** `demo@postdesk.app` / `Demo@12345` (the login page also has a "Use demo" button)

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): layers, response contract, state machines, data model, reliability
- [docs/COMPONENT_MAP.md](docs/COMPONENT_MAP.md): backend and frontend module maps, request sequence
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): step-by-step deploy on Render, Neon, Upstash and Groq

## Features

| Area | What it does |
| --- | --- |
| AI generation | You enter the business details, topic, audience, tone and platforms. A LangGraph flow writes the caption, hashtags and call to action (CTA), checks every claim, and revises once when needed. |
| Claim validation | Two checks run on each draft. **Deterministic rules** flag ranking, "best", guarantee, 100%, medical, income and instant-result claims; a flagged phrase is allowed only if it appears word for word in the business details. An **AI review pass** lists claims the facts don't support. Rule hits block approval, and AI findings are shown as warnings. Flagged phrases get a wavy underline in the preview. |
| Edit and regenerate | Manual edits are re-checked by the rules. Regenerate accepts extra instructions. Any change sends the post back to draft, so it needs approval again. |
| Approval | Approve, Reject and Edit, each with an optional note. Every action is saved in `ApprovalEvent` with the reviewer's name and a snapshot of the content. Once publishing starts, the content is locked. |
| Publishing | Publish now, or schedule for a future time. BullMQ runs a delayed job per platform, with 3 attempts and exponential backoff (5s, 10s). A failed job can be retried by hand. |
| Idempotency | The key `postId-platform` is used three times: as a **unique column** in Postgres (one job per post and platform), as the **BullMQ jobId** (one queued job per key), and in the **worker**, which skips jobs that are already published. Repeat publish requests return the existing jobs. |
| Safety in the worker | The worker re-checks that the post is still approved before publishing. If not, the job fails without retrying. |
| Dashboard | Shows total, scheduled and published posts, failed jobs, the queue broken down by status, and recent jobs. Updates live by polling. |
| Jobs | Status filter: Queued, Scheduled, Processing, Published, Failed. Job details show attempts, last error, external id, idempotency key and a log line for each attempt. |
| Authentication | Sessions are stored on the server behind a cookie that scripts can't read, sent only over HTTPS in production and only on same-site requests. Passwords are hashed with scrypt. The database keeps only a SHA-256 hash of each session token. All post, job and dashboard routes require a signed-in user, and that user is recorded in the approval history. |
| Rate limiting | A sliding-window log in Redis: a sorted set per client, updated atomically by a Lua script. It sends `RateLimit-*` and `Retry-After` headers and returns 429 when the limit is hit. Limits: 300 requests/min per user or IP for the whole API, 10/min per user for AI generation, and 10 login attempts per 15 min per IP. If Redis is down, requests are let through. |
| Themes | Light and dark graphite themes. The new theme spreads out in a growing circle from the toggle button (View Transitions API). The choice is saved, and the default follows the operating system setting. |

## Architecture

```
client/  React 19 + Vite + Tailwind, feature-based MVVM
server/  Node + Express 5 + TypeScript, feature-based clean architecture
         PostgreSQL (Prisma) or MongoDB (Mongoose), chosen with DB_PROVIDER
         BullMQ + Redis, LangGraph + Groq (Llama 3.3 70B)
```

```
Browser ──HTTP──> Express API ──Prisma──> PostgreSQL
                     │  │
                     │  └──LangGraph: generate -> validate -> revise? -> validate
                     │                 (Groq LLM + rule-based claim checks)
                     └──BullMQ queue──> Redis ──> Worker ──> Mock social provider
                                                    └──Prisma (job status, logs)
```

### Server layout (`server/src`)

```
config/env.ts                 zod-validated environment
shared/                       errors, validation, response envelope, redis, rate limit
  postgres/client.ts          Prisma client  (schema + migrations live in server/prisma/)
  mongo/connection.ts         Mongoose connection + index sync
  mongo/models.ts             Mongo schemas and indexes
repositories.ts               DB_PROVIDER -> Prisma or Mongoose repositories
features/
  generation/                 claimValidator, llm client, contentGraph (LangGraph)
  posts/                      schema (zod) -> routes (controller) -> service -> repository
  publishing/                 service, queue, worker, processor, mock provider, repository
  dashboard/                  stats endpoint
container.ts                  wires repositories into services
index.ts / worker.ts          API (+ in-process worker) / standalone worker
```

Database setup files:

| | PostgreSQL | MongoDB |
| --- | --- | --- |
| Schema | `server/prisma/schema.prisma` | `server/src/shared/mongo/models.ts` |
| Migrations | `server/prisma/migrations/` | none (indexes synced on connect) |
| Connection | `server/src/shared/postgres/client.ts` | `server/src/shared/mongo/connection.ts` |
| Repositories | `features/*/*.repository.ts` | `features/*/*.repository.mongo.ts` |

Each feature follows **routes → service → repository**:
- Services hold the business rules (approval gate, editability, idempotency, retry handling) and depend on repository *interfaces*.
- Prisma repositories are injected through `container.ts`.
- Tests inject in-memory fakes, so they need no database.

### Client layout (`client/src`)

```
features/<feature>/model       API calls and types
features/<feature>/viewmodel   hooks with state and actions (useXViewModel)
features/<feature>/view        React components, no data logic
shared/                        http client, polling hook, UI primitives
```

### Data model (PostgreSQL)

- `Post` holds the business brief, the generated content, `status` (draft, approved, rejected), `validation` (json) and `generationMeta`.
- `ApprovalEvent` is the audit trail: action, actor, note, content snapshot and time. It links to `Post` with a foreign key and cascade delete.
- `PublishJob` holds one row per post and platform: `idempotencyKey` (unique), `status` (queued, scheduled, processing, published, failed), attempts, `lastError`, `externalId` and `logs`. It also has a unique constraint on `(postId, platform)`.

### API

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/auth/login` | `{ email, password }` → sets the `pd_session` cookie |
| POST | `/api/auth/logout` | clears the session |
| GET | `/api/auth/me` | current user, or 401 |
| GET | `/api/health` | AI provider and publisher info (public) |
| GET | `/api/dashboard` | counts and recent jobs |
| GET | `/api/posts?status=` | list |
| GET | `/api/posts/:id` | includes history and jobs |
| POST | `/api/posts/generate` | brief → AI draft |
| POST | `/api/posts/:id/regenerate` | `{ instructions? }` |
| PUT | `/api/posts/:id` | `{ caption, hashtags[], cta }` |
| POST | `/api/posts/:id/approve` / `reject` | `{ note? }` |
| POST | `/api/posts/:id/publish` | `{ mode: "now" }` or `{ mode: "schedule", scheduledAt }` |
| GET | `/api/jobs?status=`, `/api/jobs/:id` | job list and details |
| POST | `/api/jobs/:id/retry` | failed jobs only |

Every response uses one envelope: `{ "status": "success" | "error", "data": ..., "message": "..." }`.
Validation errors return `400` with `data` listing `{ path, message }` for each field. Other errors:
- `404` for an unknown id.
- `409` for an invalid state change, such as publishing an unapproved post.
- `422` for approving a post with blocking claims.
- `503` when the AI provider or the queue is unavailable.

## Run locally

Requires Node 20+, PostgreSQL and Redis.

```bash
# 1. Config
cp server/.env.example server/.env      # set DATABASE_URL, REDIS_URL, GROQ_API_KEY

# 2. Server
cd server && npm install && npx prisma migrate deploy && npm run dev   # :4000, worker runs in-process

# 3. Client (second terminal)
cd client && npm install && npm run dev                                 # :5173, proxies /api
```

### With Docker

```bash
GROQ_API_KEY=your_key docker compose up --build    # app on http://localhost:4000
```

This starts Postgres, Redis, the API (which also serves the built UI) and a **separate worker** container.

### Switching database

```bash
DB_PROVIDER=postgres DATABASE_URL=postgresql://...   npm run dev   # Prisma, runs migrations on deploy
DB_PROVIDER=mongo    MONGO_URI=mongodb://...         npm run dev   # Mongoose, builds indexes on boot
```

Services only depend on repository interfaces (`PostRepository`, `PublishJobRepository`, `AuthRepository`, `DashboardRepository`). `src/repositories.ts` builds the Prisma or Mongoose versions from `DB_PROVIDER`. Both databases enforce the same guarantees:
- **Idempotency:** a unique `idempotencyKey` plus a unique `(postId, platform)`. Prisma `P2002` and Mongo `E11000` are both treated as duplicates.
- **Sessions:** stored as hashed tokens. In Mongo, a TTL index also deletes expired sessions automatically.
- **Same response shapes:** UUID string ids in both, so the API and UI behave identically.

If the URL for the selected database is missing or points to the wrong kind of database, boot stops with a clear error.

### Tests

```bash
cd server && npm test                       # unit tests + MongoDB contract tests (in-memory MongoDB)
TEST_DATABASE_URL=postgresql://localhost:5432/postpilot_test npm test   # also runs the contract on Postgres
```

The tests cover:
- the claim validator rules,
- `DB_PROVIDER` switching: aliases, required URL per provider, clear errors, factory picks the right implementation,
- a **repository contract** run against both MongoDB and PostgreSQL: CRUD, history order, unique idempotency key, atomic log append, idempotent publishing through the real service, users and sessions, dashboard stats,
- password hashing, session lifecycle and expiry,
- the sliding-window rate limiter (rolling capacity, retry time),
- the approval gate (blocking claims, edits resetting approval, content locked after publishing),
- publish idempotency,
- scheduling validation,
- retry handling (non-final vs final attempt),
- skipping already-published jobs,
- refusing to publish a post that lost its approval.

## Environment variables

| Name | Purpose |
| --- | --- |
| `DB_PROVIDER` | `postgres` (default) or `mongo`. Also accepts `postgresql`, `pg` and `mongodb` |
| `DATABASE_URL` | PostgreSQL connection string, required when `DB_PROVIDER=postgres` |
| `MONGO_URI` | MongoDB connection string, required when `DB_PROVIDER=mongo` (Atlas `mongodb+srv://` works) |
| `REDIS_URL` | Redis URL (`rediss://` for TLS, e.g. Upstash) |
| `GROQ_API_KEY` | Groq API key for generation and AI claim review |
| `GROQ_MODEL` | default `llama-3.3-70b-versatile` |
| `MOCK_FAILURE_RATE` | 0–1, share of mock publish attempts that fail (default 0.25) |
| `PUBLISH_ATTEMPTS` | BullMQ attempts per job (default 3) |
| `RUN_WORKER` | `true` runs the worker inside the API process |
| `DEMO_EMAIL` / `DEMO_PASSWORD` | demo account, created or updated on every boot |
| `SESSION_TTL_HOURS` | session lifetime (default 168) |
| `RATE_LIMIT_PER_MINUTE` / `AI_RATE_LIMIT_PER_MINUTE` | sliding-window limits (default 300 / 10) |
| `PORT` | default 4000 |

## Deployment

Step-by-step guide: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

The app is deployed on Render's free web service (see `render.yaml`) with:
- PostgreSQL on Neon,
- Redis on Upstash,
- the LLM on Groq.

All of these are free plans. The API, the BullMQ worker and the built React app run in **one process** so they fit a single free instance. Set `RUN_WORKER=false` and run `node dist/worker.js` as its own service to scale them apart, as `docker-compose.yml` does.

The free Render instance sleeps when idle, so the first request can take about 30 seconds. An external uptime ping keeps it awake, so scheduled jobs fire on time.

## Trade-offs and next steps

- **One demo account and no sign-up.** The `role` column exists; next step is separate editor and approver permissions.
- **Mock publisher.** Swapping in the Meta Graph API means adding a `SocialProvider` implementation.
- **Job logs are stored as a JSON column.** Fine for one worker; move them to a table if workers scale out.
