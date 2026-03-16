# BrieflyAI — Backend

A personalized AI-powered news briefing service. Users select topics of interest and receive a curated feed of news articles summarized by Claude AI. The backend runs a scheduled pipeline that continuously fetches, summarizes, and stores articles — ready for users to consume via a simple REST API.

---

## Table of Contents

1. [System Architecture](#1-system-architecture)
2. [AI / Data Pipeline Architecture](#2-ai--data-pipeline-architecture)
3. [Data Model](#3-data-model)
4. [API Wireframes / User Flow](#4-api-wireframes--user-flow)
5. [Vertical Slice — End-to-End Demo](#5-vertical-slice--end-to-end-demo)
6. [Running the Project](#6-running-the-project)
7. [Environment Variables](#7-environment-variables)
8. [Project Structure](#8-project-structure)

---

## 1. System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT (Browser / App)                      │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ HTTPS REST
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        NestJS API Server                            │
│                                                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────────┐ │
│  │ AuthModule   │  │ UsersModule  │  │ ArticlesModule            │ │
│  │ POST /auth/  │  │ GET  /users/ │  │ GET /feed                 │ │
│  │ register     │  │ me           │  │ (JWT-protected)           │ │
│  │ login        │  │ PUT /users/  │  └───────────────────────────┘ │
│  └──────────────┘  │ me/topics    │                                 │
│                    └──────────────┘  ┌───────────────────────────┐ │
│                                      │ TopicsModule              │ │
│                                      │ GET /topics (public)      │ │
│                                      └───────────────────────────┘ │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                   SchedulerModule (Cron)                     │  │
│  │   Every 3 min → NewsFetcherService → NewsSummarizerService   │  │
│  │                         │                    │               │  │
│  │                  NewsAPI (HTTP)       Anthropic Claude API   │  │
│  │                         └────────────────────┘               │  │
│  │                                    │                         │  │
│  │                            ArticlesService.upsertMany()      │  │
│  └──────────────────────────────────────────────────────────────┘  │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ TypeORM / pg driver
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        PostgreSQL 16                                │
│          ┌──────────────────┐    ┌────────────────────────┐        │
│          │   users table    │    │   news_article table   │        │
│          └──────────────────┘    └────────────────────────┘        │
└─────────────────────────────────────────────────────────────────────┘

External Services
  ├── NewsAPI        https://newsapi.org    (article ingestion)
  └── Anthropic API  claude-haiku-4-5       (summarization)
```

### Key Components

| Component                 | Role                                                             |
| ------------------------- | ---------------------------------------------------------------- |
| **AuthModule**            | JWT-based registration & login; bcrypt password hashing          |
| **UsersModule**           | User profile management; topic preference storage                |
| **ArticlesModule**        | Paginated feed delivery filtered by user topics                  |
| **TopicsModule**          | Static list of supported topics for validation                   |
| **NewsFetcherService**    | Calls NewsAPI, normalises raw articles per topic                 |
| **NewsSummarizerService** | Sends article content to Claude AI, returns 2–3 sentence summary |
| **SchedulerService**      | Cron job (every 3 min) orchestrating fetch → summarize → upsert  |
| **PostgreSQL**            | Persistent store for users and articles (with upsert on URL)     |

---

## 2. AI / Data Pipeline Architecture

```
                      SCHEDULER (every 3 minutes)
                               │
                   ┌───────────▼───────────┐
                   │  for each topic in    │
                   │  TopicsService.list() │
                   └───────────┬───────────┘
                               │
              ┌────────────────▼────────────────┐
              │       NewsFetcherService         │
              │  GET newsapi.org/v2/everything   │
              │  ?q={topic}&language=en          │
              │  &sortBy=publishedAt             │
              │  → RawArticle[]                  │
              │    { title, url, publishedAt,    │
              │      sourceName, rawContent }    │
              └────────────────┬────────────────┘
                               │
              ┌────────────────▼────────────────┐
              │     NewsSummarizerService        │
              │  for each article:               │
              │  Claude claude-haiku-4-5         │
              │  prompt: "Summarize in 2-3       │
              │  sentences: {title}\n{content}"  │
              │  max_tokens: 150                 │
              │  → summary: string | null        │
              └────────────────┬────────────────┘
                               │
              ┌────────────────▼────────────────┐
              │       ArticlesService            │
              │  upsertMany(articles)            │
              │  INSERT ... ON CONFLICT (url)    │
              │  DO UPDATE SET summary, ...      │
              └────────────────┬────────────────┘
                               │
              ┌────────────────▼────────────────┐
              │         PostgreSQL               │
              │      news_article table          │
              │  (indexed on topic, publishedAt) │
              └────────────────┬────────────────┘
                               │
              ┌────────────────▼────────────────┐
              │   GET /feed?limit=20&offset=0    │
              │   ArticlesService.findByTopics() │
              │   → filters by user.topics[]    │
              │   → orders by publishedAt DESC   │
              │   → returns {articles,total,...} │
              └─────────────────────────────────┘
```

**How AI factors in:**

- Claude (`claude-haiku-4-5-20251001`) is called once per article during the pipeline run.
- It receives the article `title` + `rawContent` (NewsAPI description + content fields concatenated).
- It returns a concise 2–3 sentence summary stored in `news_article.summary`.
- Users always see pre-computed summaries — the AI call is asynchronous and never on the hot path of a user request.

---

## 3. Data Model

### Entity Relationship

```
┌──────────────────────────────┐          ┌──────────────────────────────────┐
│           users              │          │          news_article             │
├──────────────────────────────┤          ├──────────────────────────────────┤
│ id            UUID  PK       │          │ id            UUID  PK           │
│ email         VARCHAR(320)   │          │ title         VARCHAR(512)       │
│               UNIQUE         │          │ url           VARCHAR(1024)      │
│ passwordHash  VARCHAR(255)   │          │               UNIQUE INDEX       │
│ selectedTopics TEXT[]        │          │ sourceName    VARCHAR(255)       │
│               DEFAULT '{}'  │          │ publishedAt   TIMESTAMPTZ        │
│ createdAt     TIMESTAMP      │          │ topic         VARCHAR(255)       │
│ updatedAt     TIMESTAMP      │          │               INDEX              │
└──────────────────────────────┘          │ rawContent    TEXT               │
                                          │ summary       TEXT               │
         (no FK — topics are              │ summarizedAt  TIMESTAMPTZ        │
          matched by string value)        └──────────────────────────────────┘
                                          Composite index: (topic, publishedAt)
```

### Schema Notes

| Design Decision                          | Rationale                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `selectedTopics TEXT[]` on User          | Simple array column avoids a join table for a small, bounded set of topic strings                |
| `url UNIQUE` on NewsArticle              | Natural deduplication key — same article from multiple pipeline runs is upserted, not duplicated |
| Composite index `(topic, publishedAt)`   | Optimises the primary feed query: filter by topic, order by recency                              |
| `summary` nullable                       | Article can be stored before summarisation completes; pipeline fills it in asynchronously        |
| `DB_SYNCHRONIZE` gated on non-production | Schema auto-sync is dev-only; production requires explicit migrations                            |

---

## 4. API Wireframes / User Flow

```
┌────────────────────────────────────────────────────────────────────┐
│  ONBOARDING FLOW                                                   │
│                                                                    │
│  1. Register          POST /auth/register                          │
│     { email, password }  ──────────────►  { accessToken }         │
│                                                                    │
│  2. Browse Topics     GET /topics                                  │
│     (public)          ──────────────►  { topics: ["technology",…]}│
│                                                                    │
│  3. Save Preferences  PUT /users/me/topics     (Bearer token)      │
│     { topics: ["technology"] } ──►  { id, email, selectedTopics } │
└────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────┐
│  DAILY USE FLOW                                                    │
│                                                                    │
│  1. Login             POST /auth/login                             │
│     { email, password }  ──────────────►  { accessToken }         │
│                                                                    │
│  2. Read Feed         GET /feed?limit=20&offset=0  (Bearer token)  │
│                       ──────────────────────────────────────────►  │
│     {                                                              │
│       articles: [                                                  │
│         {                                                          │
│           id, title, url, sourceName, publishedAt,                 │
│           topic, summary   ◄── AI-generated                        │
│         }, …                                                       │
│       ],                                                           │
│       total: 42,                                                   │
│       limit: 20,                                                   │
│       offset: 0                                                    │
│     }                                                              │
│                                                                    │
│  3. (Optional) Update Topics                                       │
│     PUT /users/me/topics  →  re-run step 2 with new topics        │
└────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────┐
│  BACKGROUND (no user interaction)                                  │
│                                                                    │
│  Every 3 min:  Scheduler ──► NewsAPI ──► Claude ──► PostgreSQL    │
│                                                                    │
│  Feed always returns pre-summarized articles.                      │
│  No AI latency on the user-facing request.                         │
└────────────────────────────────────────────────────────────────────┘
```

---

## 5. Vertical Slice — End-to-End Demo

This walkthrough covers the complete journey for a single user: **register → set topic → background pipeline runs → read summarized feed**.

### Prerequisites

- Docker & Docker Compose installed
- `NEWS_API_KEY` from [newsapi.org](https://newsapi.org)
- `ANTHROPIC_API_KEY` from Anthropic Console

### Step-by-step

**Step 1 — Start the stack**

```bash
cp .env.example .env
# Fill in NEWS_API_KEY, ANTHROPIC_API_KEY, JWT_SECRET (≥32 chars)
# Leave DB_* values as-is for Docker

docker compose up --build
# API available at http://localhost:3000
# Swagger docs at http://localhost:3000/docs
```

**Step 2 — Register a user**

```bash
curl -s -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@example.com","password":"password123"}' | jq .
# → { "accessToken": "eyJ..." }
```

Save the token:

```bash
TOKEN="eyJ..."
```

**Step 3 — Browse available topics**

```bash
curl -s http://localhost:3000/topics | jq .
# → { "topics": ["technology"] }
```

**Step 4 — Set topic preferences**

```bash
curl -s -X PUT http://localhost:3000/users/me/topics \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"topics":["technology"]}' | jq .
# → { "id": "...", "email": "demo@example.com", "selectedTopics": ["technology"], ... }
```

**Step 5 — Wait for pipeline (or trigger manually)**

The scheduler runs every 3 minutes automatically. To verify articles are being ingested, watch logs:

```bash
docker compose logs -f api | grep -E "Scheduler|fetch|summarize|upsert"
```

**Step 6 — Read the feed**

```bash
curl -s "http://localhost:3000/feed?limit=5&offset=0" \
  -H "Authorization: Bearer $TOKEN" | jq '.articles[] | {title, summary, topic}'
# → [
#     {
#       "title": "New AI chip breaks speed records",
#       "summary": "Researchers unveiled a new AI chip...",
#       "topic": "technology"
#     },
#     ...
#   ]
```

**Step 7 — Paginate**

```bash
curl -s "http://localhost:3000/feed?limit=5&offset=5" \
  -H "Authorization: Bearer $TOKEN" | jq '{total, limit, offset}'
```

**Step 8 — View Swagger UI**

Open `http://localhost:3000/docs` in your browser. Use the **Authorize** button to paste your `accessToken` and explore all endpoints interactively.

---

## 6. Running the Project

### Option A — Docker Compose (recommended)

```bash
# Start Postgres + API
docker compose up --build

# Stop
docker compose down

# Stop and remove volumes (wipes DB)
docker compose down -v
```

### Option B — Local development

```bash
# 1. Install dependencies
npm install

# 2. Start Postgres (or use Docker just for DB)
docker compose up postgres -d

# 3. Copy and configure environment
cp .env.example .env
# Edit .env — set DB_HOST=localhost, DB_SYNCHRONIZE=true

# 4. Run in watch mode
npm run start:dev
```

---

## 7. Environment Variables

| Variable            | Required | Default       | Description                            |
| ------------------- | -------- | ------------- | -------------------------------------- |
| `NODE_ENV`          | No       | `development` | Set to `production` for prod mode      |
| `PORT`              | No       | `3000`        | HTTP port the API listens on           |
| `DB_HOST`           | Yes      | —             | Postgres host (`postgres` in Docker)   |
| `DB_PORT`           | No       | `5432`        | Postgres port                          |
| `DB_USER`           | Yes      | —             | Postgres username                      |
| `DB_PASSWORD`       | Yes      | —             | Postgres password                      |
| `DB_NAME`           | No       | `brieflyai`   | Database name                          |
| `DB_SYNCHRONIZE`    | No       | `false`       | Auto-sync schema (dev only)            |
| `DB_SSL`            | No       | `false`       | Enable SSL for DB connection           |
| `JWT_SECRET`        | Yes      | —             | Secret for signing JWTs (min 32 chars) |
| `JWT_EXPIRES_IN`    | No       | `7d`          | JWT expiry duration                    |
| `NEWS_API_KEY`      | Yes      | —             | API key from newsapi.org               |
| `ANTHROPIC_API_KEY` | Yes      | —             | API key from Anthropic Console         |

---

## 8. Project Structure

```
src/
├── app.module.ts              # Root module — wires everything together
├── config.ts                  # Typed config from environment variables
├── main.ts                    # Bootstrap: ValidationPipe, Swagger, listen
│
├── auth/
│   ├── auth.controller.ts     # POST /auth/register, POST /auth/login
│   ├── auth.service.ts        # register(), login(), JWT issuance
│   ├── jwt.strategy.ts        # Passport JWT strategy
│   ├── jwt-auth.guard.ts      # Guard applied to protected routes
│   └── dto/
│       ├── register.dto.ts
│       └── login.dto.ts
│
├── users/
│   ├── user.entity.ts         # TypeORM entity for `users` table
│   ├── users.controller.ts    # GET /users/me, PUT /users/me/topics
│   ├── users.service.ts       # CRUD + topic validation logic
│   └── dto/
│       └── update-topics.dto.ts
│
├── articles/
│   ├── article.entity.ts      # TypeORM entity for `news_article` table
│   ├── articles.controller.ts # GET /feed
│   └── articles.service.ts    # upsertMany(), findByTopics()
│
├── topics/
│   ├── topics.controller.ts   # GET /topics
│   └── topics.service.ts      # listAvailableTopics()
│
├── news-fetcher/
│   └── news-fetcher.service.ts  # fetchByTopic() → NewsAPI call
│
├── news-summarizer/
│   └── news-summarizer.service.ts  # summarize() → Claude API call
│
└── scheduler/
    └── scheduler.service.ts   # @Cron every 3 min: fetch + summarize + upsert
```

---

## What Was Built (Requirements Checklist)

- [x] **System Architecture** — NestJS modular monolith with PostgreSQL, external NewsAPI and Anthropic Claude integrations
- [x] **AI / Data Pipeline** — Scheduled pipeline: fetch → AI summarize → upsert, fully decoupled from user requests
- [x] **Data Model** — `users` (with topic preferences) and `news_article` (with AI summaries) entities
- [x] **User Flow Wireframes** — ASCII flow diagrams for onboarding and daily use
- [x] **Vertical Slice** — Complete end-to-end demo: register, set topics, pipeline ingestion, feed retrieval
- [x] **Docker support** — Single `docker compose up` spins up API + Postgres
- [x] **Swagger docs** — Interactive API docs at `/docs` with Bearer auth
- [x] **JWT Auth** — Secure registration, login, and protected routes
- [x] **Paginated feed** — `GET /feed?limit=&offset=` returns articles filtered by user topics, ordered by recency

---

_Built with [NestJS](https://nestjs.com) · [TypeORM](https://typeorm.io) · [PostgreSQL](https://www.postgresql.org) · [Anthropic Claude](https://www.anthropic.com) · [NewsAPI](https://newsapi.org)_
