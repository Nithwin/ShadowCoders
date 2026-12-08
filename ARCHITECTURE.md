# ShadowCoders Architecture

This document describes the current production architecture. The backend is a Go
service built on chi and net/http with PostgreSQL through GORM. The frontend is a
Next.js application.

## System Overview

```text
+-------------------+        HTTPS         +---------------------------+
|  Student / Admin  | -------------------> |  Reverse proxy (TLS)      |
|  Browser          |                      +-------------+-------------+
+---------+---------+                                    |
          |                                              |
          |                        +---------------------+---------------------+
          |                        |                                           |
          v                        v                                           v
+-------------------+      +-------------------+                     +-------------------+
| Next.js frontend  |      | Go API (chi)      |                     | Static uploads    |
| Port 3000         |      | Port 8080         |                     | /uploads          |
+-------------------+      +---------+---------+                     +-------------------+
                                     |
                     +---------------+---------------+
                     |                               |
                     v                               v
           +-------------------+           +-------------------+
           | PostgreSQL 16     |           | Redis 7           |
           | Primary data      |           | Optional support  |
           +-------------------+           +-------------------+
                                     |
                                     v
                           +-------------------+
                           | Code execution    |
                           | Python, Node,     |
                           | C, C++, Java      |
                           +-------------------+
```

## Components

### Frontend

- Next.js App Router with React 19 and TypeScript.
- Student and administrator route groups under `frontend/app`.
- Axios client in `frontend/lib/api.ts` with automatic access token refresh.
- Server-side rewrites optionally proxy `/api` to the Go service.
- Client-side proctoring signals are sent to the proctoring API.

### Backend

The Go service is organized into the following packages:

| Package | Responsibility |
| ------- | -------------- |
| `cmd/server` | Process startup, configuration, database migration, graceful shutdown |
| `internal/api` | HTTP handlers, routing, middleware, request validation |
| `internal/config` | Environment configuration |
| `internal/database` | Connection and AutoMigrate setup |
| `internal/models` | GORM models and JSON column types |
| `pkg/jwt` | Access and refresh token signing and validation |

HTTP middleware:

- Request ID and real client IP
- Structured request logging
- Panic recovery
- CORS with configurable origins and local development defaults
- Request timeout
- Fixed-window rate limiting with exemptions for attempt and proctoring routes
- Bearer token authentication
- Role enforcement for staff and admin routes

### Database

PostgreSQL stores all platform state. GORM models define the schema and
`AutoMigrate` keeps it current at startup. The models cover:

- Users and refresh tokens
- Exams, assignments, sections, and section question links
- Questions and question pools
- Attempts, attempt sections, and responses
- Proctoring events
- Evaluations, rubrics, assets, response artifacts, and grading jobs
- Exam templates, question reports
- Redeem items, redeem orders, points history, and notifications
- Dynamic exam sessions

JSON is stored in `jsonb` columns. Arrays use PostgreSQL `text[]`. Composite
unique indexes protect attempt, response, section link, attempt section, and
dynamic session identity.

### Redis

Redis is used for distributed rate limiting, attempt start locks, idempotency
keys, server-authoritative attempt deadlines, short-lived student exam briefing
cache entries, and health reporting. The API degrades to in-memory rate limiting
when Redis is unavailable.

## Request Lifecycle

```text
Client
  -> reverse proxy
  -> chi router
  -> request ID, logging, recovery, CORS, timeout, rate limit
  -> authentication middleware
  -> role middleware for privileged routes
  -> handler
  -> GORM query or transaction
  -> JSON response
```

Errors are returned with a consistent envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Descriptive message"
  }
}
```

## Authentication and Authorization

- Passwords are hashed with bcrypt.
- Access tokens are JWTs valid for three hours and contain user ID and role.
- Refresh tokens are signed JWTs valid for seven days. Their SHA-256 hash, token
  ID, user ID, and expiry are stored in the database.
- Refresh tokens are delivered in an `httpOnly` cookie named `refreshToken`.
- Logout removes the stored refresh token and clears the cookie.
- Protected routes require an `Authorization: Bearer <token>` header.
- Role middleware allows staff and administrator access to management routes.

Roles:

| Role | Capabilities |
| ---- | ------------ |
| `STUDENT` | Take assigned exams, view results, manage profile, redeem points |
| `STAFF` | Manage exams, questions, sections, grading, analytics, reports |
| `ADMIN` | All staff capabilities plus administrative operations |

## Exam and Attempt Lifecycle

### Standard Exams

1. Staff creates an exam and default sections.
2. Staff adds questions and links them to sections.
3. Staff assigns the exam and publishes it.
4. A student starts an attempt. Question order is persisted in `orderMap`.
5. The student saves responses and may run code.
6. Submission grades responses and records score and maximum score.
7. Results become visible according to `releaseResults`.
8. Staff may reset, resume, force-submit, or re-evaluate attempts.

### Dynamic Exams

- Dynamic sessions track the current difficulty and question history.
- The adaptive endpoint assigns the next visible question and appends it to the
  attempt order map.
- Only questions present in the order map are exposed to the student.

## Grading

### Multiple Choice

- Correct and incorrect selections are counted.
- Score follows `(matches - mismatches) / totalCorrect * points`, floored at zero.
- Verdicts are `PASS`, `PARTIAL`, or `FAIL`.

### Coding and SQL

- The API runs submissions in a temporary directory with a timeout.
- Visible or hidden test cases are selected per request.
- Output is compared after trimming whitespace.
- Scores follow the ratio of passed test cases.

### Essays

- Manual evaluations are stored with rubric, score, comments, and final flag.
- Final evaluations update response points and recalculate the attempt score.
- The essay endpoint currently produces a deterministic heuristic grade and stores
  it as a non-final AI evaluation.

## Analytics

Analytics are computed from persisted attempts and responses:

- Exam statistics: averages, highs, lows, completion rate, time spent
- Question metrics: average score, pass rate, difficulty approximation
- Performance trends: submitted attempts ordered by time
- Time analysis: average, minimum, maximum, and median attempt time
- Global leaderboard: best aggregate performance across exams
- Dashboard overview: totals, weekly growth, recent activity
- Student insights: average score, rank, strengths, weak areas, streak

## Deployment

### Compose Stack

```text
postgres  -> port 5433 on host, 5432 inside the network
redis     -> port 6380 on host, 6379 inside the network
backend   -> port 8080 on host and inside the network
```

The backend image is built in multiple stages:

1. Go builder downloads modules and compiles a static binary.
2. Alpine runtime installs CA certificates, timezone data, Python, Node, gcc,
   g++, and OpenJDK.
3. The service runs as a non-root user.

### Reverse Proxy

Recommended production layout:

- Terminate TLS at Nginx or another reverse proxy.
- Proxy `/` to the Next.js server on port 3000.
- Proxy `/api`, `/uploads`, and `/healthz` to the Go service on port 8080.
- Preserve `Authorization` and client IP headers.

## Security

- Replace default secrets and seed credentials before deployment.
- Restrict CORS to trusted origins.
- Use HTTP-only, secure cookies behind TLS.
- Rate limiting is enabled for general API traffic.
- Code execution is timeout-bound but should be isolated in a container or VM for
  untrusted users.
- Uploaded assets are served from a dedicated directory and stored by date.

## Operational Notes

- The API exposes `/healthz` and `/api/v1/healthz`.
- Logs are emitted as structured key-value records.
- The process handles `SIGINT` and `SIGTERM` with a graceful shutdown window.
- Database migrations run automatically at startup.
- Uploads require a writable `UPLOADS_DIR`.

## Extension Points

- Replace process-level code execution with a sandboxed runner service.
- Add WebSocket transport for notifications and live monitoring.
- Add an external AI provider behind the generation interface.
- Add background workers for long-running grading and email delivery.

## Related Documents

- `README.md`
- `docs/01_PROJECT_OVERVIEW.md`
- `docs/02_BACKEND_PLAN.md`
- `docs/04_DATABASE_SCHEMA.md`
- `docs/05_API_SPECIFICATION.md`
- `docs/06_TECH_DECISIONS.md`
- `docs/07_BACKEND_BUILD_GUIDE.md`
