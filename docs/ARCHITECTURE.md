# Architecture

## System overview

```mermaid
flowchart LR
  U[Browser<br/>React SPA] -- "HTTPS /api/*<br/>{status,data,message}" --> API[Express API]
  API -- Prisma --> PG[(PostgreSQL)]
  API -- "LangGraph<br/>generate → validate → revise" --> LLM[Groq LLM]
  API -- "add job<br/>jobId = idempotency key" --> Q[(Redis<br/>BullMQ queue)]
  Q --> W[Publish worker]
  W -- status, attempts, logs --> PG
  W -- publish --> M[Mock social provider<br/>Facebook / Instagram]
```

In production, the API, the worker and the built React files run in **one Node process** (`RUN_WORKER=true`), so they fit one free instance. `docker-compose.yml` runs the worker as its own container instead. Both modes use the same code; only the entrypoint differs (`index.ts` or `worker.ts`).

## Storage: PostgreSQL or MongoDB

`DB_PROVIDER` picks the storage at boot. `src/repositories.ts` returns one `Repositories` object, and nothing else in the app knows which database is behind it.

```mermaid
flowchart LR
  env[DB_PROVIDER] --> f{createRepositories}
  f -- postgres --> p[Prisma repositories<br/>PostgreSQL]
  f -- mongo --> m[Mongoose repositories<br/>MongoDB]
  p & m --> I[PostRepository · PublishJobRepository<br/>AuthRepository · DashboardRepository]
  I --> S[PostService · PublishingService · AuthService · worker]
```

| Concern | PostgreSQL (Prisma) | MongoDB (Mongoose) |
| --- | --- | --- |
| Ids | `uuid` primary keys | `_id` holds a UUID string, mapped to `id` |
| Idempotency | `UNIQUE(idempotencyKey)`, `UNIQUE(postId, platform)` | Same unique indexes, built before the server accepts requests |
| Duplicate detection | `P2002` | `E11000` (both go through `isDuplicateKeyError`) |
| History and jobs | foreign keys with cascade delete | separate collections joined in the repository |
| Job log append | read-modify-write on a JSON column | atomic `$push` |
| Expired sessions | removed on lookup | removed on lookup, plus a TTL index |
| Schema changes | `prisma migrate deploy` on start | indexes synced on connect |

A single contract test suite (`src/test/repositories.contract.test.ts`) runs the same assertions against both databases.

## Layers (backend)

Each feature folder has the same layers. A request goes down the layers in this order:

| Layer | File | Responsibility |
| --- | --- | --- |
| Route / controller | `*.routes.ts` | HTTP only: validates input with zod, reads the actor, calls the service, wraps the result with `ok()` |
| Schema | `*.schema.ts` | Request contracts (zod). Invalid input never reaches a service |
| Service | `*.service.ts` | Business rules: the approval gate, editability, idempotency, scheduling, retry policy |
| Repository | `*.repository.ts` | Data access behind an interface. Prisma version in production, in-memory fakes in tests |
| Infrastructure | `publish.queue.ts`, `publish.worker.ts`, `llm.ts`, `mockProvider.ts` | BullMQ, Groq and the social provider, each behind an interface |

Services never import Prisma, Express or BullMQ directly. They receive their dependencies through the constructor; `container.ts` wires them together. This is why the unit tests can check the approval gate, idempotency and retry logic without a database or Redis.

## Frontend (MVVM per feature)

| Layer | Folder | Responsibility |
| --- | --- | --- |
| Model | `features/<f>/model` | Types and API calls (`postsApi`, `jobsApi`, `dashboardApi`) |
| ViewModel | `features/<f>/viewmodel` | `useXViewModel` hooks: state, derived values, actions, polling |
| View | `features/<f>/view` | Components that render what the ViewModel exposes, with no fetch logic |
| Shared | `shared/` | HTTP client (unwraps the envelope), polling hook, UI primitives |

## API response contract

Every endpoint returns the same envelope.

```json
{ "status": "success", "data": { "...": "..." }, "message": "Post approved" }
```

```json
{ "status": "error", "data": [{ "path": "topic", "message": "Too small" }], "message": "Validation failed" }
```

| HTTP | When |
| --- | --- |
| 200 / 201 / 202 | Success, created, accepted (queued) |
| 400 | Validation failed, malformed JSON, past schedule time |
| 401 | Not signed in, session expired, wrong credentials |
| 429 | Rate limit exceeded (`data.retryAfterSeconds`) |
| 404 | Unknown post, job or route |
| 409 | Invalid state change: publishing an unapproved post, editing after publishing started, retrying a job that has not failed |
| 422 | Approving a post that still has blocking claims (`data` lists them) |
| 502 | The AI provider failed (rate limit, bad output) |
| 503 | AI key not configured, or the queue is unavailable |
| 500 | Unexpected error. It is logged; no internal details are leaked |

## State machines

```mermaid
stateDiagram-v2
  direction LR
  [*] --> draft: generate
  draft --> draft: edit / regenerate
  draft --> approved: approve (no blocking claims)
  draft --> rejected: reject
  approved --> draft: edit / regenerate (re-approval needed)
  approved --> rejected: reject (only before publishing)
  rejected --> draft: edit / regenerate
  approved --> [*]: publish requested (content locked)
```

```mermaid
stateDiagram-v2
  direction LR
  [*] --> queued: publish now
  [*] --> scheduled: schedule (BullMQ delayed job)
  scheduled --> processing: delay elapsed
  queued --> processing: worker picks up
  processing --> published: provider ok
  processing --> queued: attempt failed, retries left (exp. backoff)
  processing --> failed: last attempt failed / post no longer approved
  failed --> queued: manual retry
```

## Security

- **Sessions.**
  - A random 32-byte token goes into the `pd_session` cookie: `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
  - The database stores only its SHA-256 hash as `Session.id`. Sessions expire after `SESSION_TTL_HOURS`. Logout deletes the row.
  - Login returns one generic message for a wrong email or a wrong password, so attackers can't tell which emails have accounts.
- **Passwords.** scrypt with a 16-byte random salt per password, compared in constant time (`timingSafeEqual`).
- **CSRF.** The cookie is `SameSite=Lax` and the API only accepts JSON bodies. The UI and the API are served from the same origin, so no CORS headers are needed.
- **Rate limiting.** A sliding-window log stored in Redis:

  ```
  ZREMRANGEBYSCORE key 0 (now - window)   -- drop requests older than the window
  ZCARD key                               -- requests in the last `window` ms
  if count < limit: ZADD key now id; PEXPIRE key window -> allowed
  else: retryAfter = oldest + window - now               -> 429
  ```

  It runs as one Lua script, so concurrent requests can't both slip past the limit. A fixed window lets through bursts of twice the limit at a window boundary; this method doesn't. Clients get `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Policy` and `Retry-After`. If Redis is unreachable, requests are let through, so the limiter can't take the API down.

  | Scope | Key | Limit |
  | --- | --- | --- |
  | All `/api` | user id, or IP when signed out | 300 / 60s |
  | AI generate and regenerate | user id | 10 / 60s |
  | Login | IP | 10 / 15 min |

## Reliability

- **Approval gate.** It is enforced in two places: by `PublishingService` when the request comes in (409), and again by the worker when the job runs. The second check covers a post whose approval changed after it was queued.
- **Idempotency.** The key `postId-platform` acts at three levels:
  - a Postgres unique constraint, which turns duplicate requests into a no-op that returns the existing jobs;
  - the BullMQ `jobId`, which stops a second copy of the job from being queued;
  - a check in the worker, which skips jobs already marked `published`.

  The mock provider also honours the key, as real APIs do.
- **Retries.** BullMQ runs `attempts: 3` with exponential backoff starting at 5s. The processor sets `failed` only on the final attempt and keeps the job `queued` between attempts. Non-retryable errors use BullMQ's `UnrecoverableError`.
- **Delayed jobs survive restarts.** They live in Redis. If the free instance sleeps, they run when the worker comes back.
- **Audit.** Every generate, edit, approve, reject and publish request writes an `ApprovalEvent` with the actor and a snapshot of the content. Every job attempt appends a log line.

## Data model

```mermaid
erDiagram
  User ||--o{ Session : "sessions"
  Post ||--o{ ApprovalEvent : "history"
  Post ||--o{ PublishJob : "jobs (max 1 per platform)"
  Post {
    uuid id PK
    string businessName
    string businessDetails
    string topic
    string targetAudience
    enum tone
    enum[] platforms
    string caption
    string[] hashtags
    string cta
    enum status "draft|approved|rejected"
    json validation "blocking[], warnings[]"
    json generationMeta
  }
  ApprovalEvent {
    uuid id PK
    uuid postId FK
    enum action
    string actor
    string note
    json snapshot
    datetime createdAt
  }
  PublishJob {
    uuid id PK
    uuid postId FK
    enum platform
    string idempotencyKey UK
    enum status "queued|scheduled|processing|published|failed"
    datetime scheduledAt
    int attempts
    int maxAttempts
    string lastError
    string externalId
    json logs
  }
```

Indexes:
- `PublishJob.idempotencyKey` (unique)
- `(postId, platform)` (unique)
- `Post.status`
- `Post.createdAt`
- `PublishJob.status`
- `(ApprovalEvent.postId, createdAt)`

## AI pipeline (LangGraph)

```mermaid
flowchart LR
  S((start)) --> G[generate<br/>caption, hashtags, CTA as JSON]
  G --> V[validate<br/>rule checks + AI claim review]
  V -- "issues and revisions < 1" --> R[revise<br/>rewrite without flagged claims]
  R --> V
  V -- "clean or revised once" --> E((end))
```

- **Rule checks** (`claimValidator.ts`) are deterministic. They look for ranking, "best", guarantee, 100%, medical, financial and instant-result claims. A rule hit blocks approval unless the phrase appears in the business details the user wrote.
- **AI claim review** asks the model to list claims the facts don't support. These are shown as warnings.
- **Manual edits** are re-checked with the rules only. This is fast, deterministic and needs no AI call.
