# Component map

## Backend (`server/src`)

```mermaid
flowchart TB
  subgraph entry[Entrypoints]
    index[index.ts<br/>API + in-process worker]
    workerEntry[worker.ts<br/>standalone worker]
  end
  app[app.ts<br/>express, routes, static client, error handler]
  container[container.ts<br/>dependency wiring]
  factory[repositories.ts<br/>DB_PROVIDER → Prisma or Mongoose]
  container --> factory

  subgraph posts[features/posts]
    pr[post.routes.ts]
    ps[post.schema.ts]
    psv[PostService]
    prepo[PostRepository]
  end
  subgraph gen[features/generation]
    graph[contentGraph.ts<br/>LangGraph]
    rules[claimValidator.ts]
    llm[llm.ts<br/>Groq client]
  end
  subgraph pub[features/publishing]
    jr[publishing.routes.ts]
    pubsvc[PublishingService]
    queue[publish.queue.ts<br/>BullMQ Queue]
    worker[publish.worker.ts<br/>BullMQ Worker]
    proc[publish.processor.ts]
    jrepo[PublishJobRepository]
    mock[MockSocialProvider]
  end
  subgraph auth[features/auth]
    ar[auth.routes.ts<br/>login, logout, me]
    am[auth.middleware.ts<br/>loadUser, requireAuth]
    asv[AuthService<br/>sessions, scrypt]
    arepo[AuthRepository]
  end
  subgraph rl[shared/rateLimit]
    rlm[rateLimit middleware]
    sw[sliding window<br/>Redis ZSET + Lua]
  end
  subgraph dash[features/dashboard]
    dr[dashboard.routes.ts]
  end
  subgraph shared[shared]
    respond[respond.ts<br/>ok / fail envelope]
    errors[errors.ts]
    validate[validate.ts]
    prisma[prisma.ts]
    redis[redis.ts]
  end

  index --> app
  index --> worker
  workerEntry --> worker
  app --> pr & jr & dr
  pr --> ps & validate & respond
  pr --> container
  jr --> container
  container --> psv & pubsvc
  psv --> prepo & graph & rules
  graph --> llm & rules
  pubsvc --> prepo & jrepo & queue
  worker --> proc
  proc --> prepo & jrepo & mock
  dr --> jrepo & prisma
  prepo & jrepo --> prisma
  queue & worker --> redis
  app --> errors --> respond
  app --> am & rlm & ar
  am & ar --> asv --> arepo --> prisma
  rlm --> sw --> redis
```

| Module | Depends on | Used by |
| --- | --- | --- |
| `PostService` | `PostRepository`, `LlmClient`, `contentGraph`, `claimValidator` | `post.routes` |
| `PublishingService` | `PostRepository`, `PublishJobRepository`, `PublishQueue` | `post.routes` (publish), `publishing.routes` (retry) |
| `processPublishJob` | `PostRepository`, `PublishJobRepository`, `SocialProvider` | `publish.worker` |
| `contentGraph` | `LlmClient`, `claimValidator` | `PostService` |
| `respond.ok / fail` | — | every route, `errorHandler` |

## Frontend (`client/src`)

```mermaid
flowchart TB
  App[App.tsx<br/>router + RequireAuth] --> Login[LoginPage] --> avm[useLoginViewModel] --> authp[AuthProvider / authApi]
  App --> Shell[app/AppShell<br/>sidebar, user, top bar, ThemeToggle]
  Shell --> Dash[DashboardPage]
  Shell --> Compose[ComposePage]
  Shell --> Posts[PostsPage]
  Shell --> Detail[PostDetailPage]
  Shell --> Jobs[JobsPage]

  Dash --> dvm[useDashboardViewModel] --> dapi[dashboardApi]
  Compose --> cvm[useComposeViewModel] --> papi[postsApi]
  Posts --> lvm[usePostsViewModel] --> papi
  Detail --> pvm[usePostDetailViewModel] --> papi
  Detail --> Preview[PostPreview<br/>FB / IG preview with proof marks]
  Jobs --> jvm[useJobsViewModel] --> japi[jobsApi]

  dapi & papi & japi --> http[shared/api/http.ts<br/>unwraps status, data, message]
  dvm & lvm & jvm --> poll[shared/api/usePolling]
  Dash & Compose & Posts & Detail & Jobs --> ui[shared/ui<br/>Button, Card, StatusBadge, Tabs, Field]
```

| Screen | Route | ViewModel exposes |
| --- | --- | --- |
| Login | `/login` | credentials, `submit`, `useDemo` |
| Overview | `/` | stats, success rate, recent jobs (polls every 3s) |
| New post | `/compose` | form state, validation, `submit`, `fillSample` |
| Posts | `/posts` | filtered posts, status tabs (polls every 5s) |
| Post detail | `/posts/:id` | preview content, claim issues, edit draft, `regenerate`, `approve`, `reject`, `publish`, history (polls while jobs are running) |
| Jobs | `/jobs` | jobs, per-status counts, selected job, `retry` (polls every 2.5s) |

## Request lifecycle example: approve, then publish

```mermaid
sequenceDiagram
  participant V as PostDetail View
  participant VM as usePostDetailViewModel
  participant API as Express
  participant S as PublishingService
  participant DB as Postgres
  participant Q as BullMQ/Redis
  participant W as Worker
  V->>VM: click Publish
  VM->>API: POST /api/posts/:id/publish {mode:"now"}
  API->>S: requestPublish()
  S->>DB: post.status == approved?
  S->>DB: INSERT PublishJob (unique idempotencyKey)
  S->>Q: add(jobId = key, attempts 3, backoff)
  API-->>VM: 202 {status:"success", data:{created,duplicates}, message}
  Q->>W: job
  W->>DB: status = processing, attempt n
  W->>W: provider.publish()
  alt success
    W->>DB: status = published, externalId
  else failure with retries left
    W->>DB: status = queued, lastError
    Q-->>W: retry after backoff
  else final failure
    W->>DB: status = failed
  end
  VM->>API: poll GET /api/posts/:id
```
