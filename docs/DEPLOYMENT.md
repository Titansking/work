# Deployment

Postdesk deploys as **one web service** that runs the API, the worker and the React app together, plus three managed services:
- PostgreSQL on Neon,
- Redis on Upstash,
- the LLM on Groq.

All of them have free plans.

## 1. Create the managed services

| Service | Steps | Value to copy |
| --- | --- | --- |
| **Neon** (neon.tech) | Create a project. Under Connection details, turn **Connection pooling off** | Direct connection string, `postgresql://...neon.tech/neondb?sslmode=require`, as `DATABASE_URL` |
| **Upstash** (upstash.com) | Create a Redis database (any region near the app) | The `rediss://default:<password>@<host>:6379` URL, as `REDIS_URL` |
| **MongoDB Atlas** (optional, instead of Neon) | Create a free M0 cluster. Under Network Access, allow `0.0.0.0/0`. Create a database user | `mongodb+srv://...` as `MONGO_URI`, and set `DB_PROVIDER=mongo` |
| **Groq** (console.groq.com) | Go to API Keys and create a key | `GROQ_API_KEY` |

Use the **direct** Neon URL, not the pooled one. `prisma migrate deploy` needs a direct connection, and the pooler runs PgBouncer in transaction mode.

## 2. Push to GitHub

```bash
git remote add origin https://github.com/<user>/postdesk.git
git push -u origin main
```

## 3. Deploy on Render

**Option A: Blueprint.** The repo has a `render.yaml`.
1. Render dashboard → **New → Blueprint**, then choose the repo.
2. Render reads `render.yaml` and asks for `DATABASE_URL`, `REDIS_URL` and `GROQ_API_KEY`. Paste them.
3. Click **Apply**. The first build takes about 3–4 minutes.

**Option B: manual Web Service**

| Setting | Value |
| --- | --- |
| Runtime | Node |
| Build command | `cd client && npm ci --include=dev && npm run build && cd ../server && npm ci --include=dev && npm run build` |
| Start command | `cd server && npm run start:prod` (runs migrations only when `DB_PROVIDER=postgres`) |
| Health check path | `/api/health` |
| Instance type | Free |
| Env vars | `NODE_VERSION=22`, `NODE_ENV=production`, `DATABASE_URL`, `REDIS_URL`, `GROQ_API_KEY`, `RUN_WORKER=true`, `MOCK_FAILURE_RATE=0.25` |

Migrations run on every start (`prisma migrate deploy` is safe to repeat).

## 4. Keep the free instance awake

Render's free web services sleep after 15 minutes without traffic. To keep the worker running so scheduled posts go out on time, set up a ping:
- Create a free job on **cron-job.org** (or UptimeRobot).
- URL: `https://<app>.onrender.com/api/health`
- Interval: every 10 minutes.

Even without the ping, scheduled jobs are not lost. They stay in Redis and run as soon as the instance wakes up.

## 5. Smoke test the live app

1. Open `https://<app>.onrender.com` and sign in with `demo@postdesk.app` / `Demo@12345`. The sidebar should show **AI: groq**.
2. Go to **New post**, click **Fill sample business**, then **Generate draft**.
3. Check the claim panel, then click **Approve** and **Publish now**.
4. Open **Jobs** and watch the jobs move from queued to processing to published. Some attempts fail on purpose and retry.
5. Schedule another post two minutes ahead. It appears as **Scheduled**, then publishes.
6. Click **Publish** twice on the same post. The second response says no duplicate jobs were created.

## Local / Docker

```bash
# Native
cp server/.env.example server/.env   # fill values
cd server && npm install && npx prisma migrate deploy && npm run dev
cd client && npm install && npm run dev   # http://localhost:5173

# Docker (Postgres + Redis + API + separate worker)
GROQ_API_KEY=... docker compose up --build   # http://localhost:4000
```

## Environment variables

| Name | Required | Default | Notes |
| --- | --- | --- | --- |
| `DB_PROVIDER` | no | `postgres` | `postgres` or `mongo` |
| `DATABASE_URL` | if postgres | — | PostgreSQL connection string |
| `MONGO_URI` | if mongo | — | MongoDB connection string |
| `REDIS_URL` | yes | `redis://127.0.0.1:6379` | `rediss://` enables TLS |
| `GROQ_API_KEY` | for AI | — | Without it, generate returns 503 |
| `GROQ_MODEL` | no | `llama-3.3-70b-versatile` | |
| `MOCK_FAILURE_RATE` | no | `0.25` | 0 disables simulated failures |
| `PUBLISH_ATTEMPTS` | no | `3` | |
| `RUN_WORKER` | no | `true` | `false` when the worker runs as its own process |
| `PORT` | no | `4000` | Render sets this itself |
| `NODE_ENV` | prod | — | Set to `production` on Render so cookies get the `Secure` flag |
| `DEMO_EMAIL` / `DEMO_PASSWORD` | no | `demo@postdesk.app` / `Demo@12345` | Demo account, created on boot |
| `SESSION_TTL_HOURS` | no | `168` | |
| `RATE_LIMIT_PER_MINUTE` | no | `300` | |
| `AI_RATE_LIMIT_PER_MINUTE` | no | `10` | |
