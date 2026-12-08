# ShadowCoders

ShadowCoders is an online examination platform for educational institutions. It
supports multiple question types, timed and sectioned exams, automated and manual
grading, proctoring event capture, analytics, points and redemption workflows,
and a Next.js student and administrator portal.

The backend is written in Go using chi and net/http with PostgreSQL via GORM. The
frontend is a Next.js application using React and TypeScript.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Go](https://img.shields.io/badge/Go-1.26-00ADD8.svg)](https://go.dev)
[![Next.js](https://img.shields.io/badge/Next.js-16-black.svg)](https://nextjs.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791.svg)](https://www.postgresql.org)

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Repository Layout](#repository-layout)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [API](#api)
- [Database](#database)
- [Code Execution](#code-execution)
- [Testing](#testing)
- [Deployment](#deployment)
- [Project Status](#project-status)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

## Features

### Exam Management

- Create, update, publish, close, and delete exams
- Assign exams to all students, cohorts, specific student IDs, or registration numbers
- Overall timing, per-section timing, or both
- Section lock policies and question randomization
- Configurable attempt limits, negative marking, and allowed languages
- Static and dynamic exam modes

### Question Types

- Multiple choice
- Coding
- SQL
- Essay
- Speaking
- Listening
- Reading
- Fill in the blank

### Attempts and Grading

- Start, resume, autosave, submit, and force-submit attempts
- Server-side multiple choice grading
- Code execution against visible or hidden test cases
- Manual evaluation with rubrics
- Score override and re-evaluation workflows
- Leaderboards and rank calculation
- Excel export of exam results

### Analytics and Operations

- Exam statistics, question metrics, performance trends, and time analysis
- Student insights, activity calendar, and streak statistics
- Notifications, points history, and redemption approvals
- Proctoring event capture and summaries
- System resource reporting
- Template reuse for exam structures

### Platform

- JWT authentication with refresh token rotation storage
- Role-based access control for students, staff, and administrators
- Docker Compose stack for PostgreSQL, Redis, and the API
- Health check endpoint

## Technology Stack

### Backend

| Component | Technology |
| --------- | ---------- |
| Language | Go 1.26 |
| HTTP router | chi v5 on net/http |
| ORM | GORM 1.31 |
| Database | PostgreSQL 16 |
| Authentication | JWT access tokens, SHA-256 hashed refresh tokens, bcrypt passwords |
| Excel export | excelize |
| Container | Multi-stage Docker build |

### Frontend

| Component | Technology |
| --------- | ---------- |
| Framework | Next.js 16 |
| UI library | React 19 |
| Language | TypeScript 6 |
| Styling | Tailwind CSS 4 |
| Components | Radix UI, Headless UI |
| Forms | React Hook Form and Zod |
| Charts | Recharts |
| Editor | Monaco Editor |
| Tests | Vitest and Playwright |

### Infrastructure

- PostgreSQL 16 (Docker)
- Redis 7 (Docker, optional for current features)
- Docker Compose

## Repository Layout

```text
exam-portal/
├── backend/
│   ├── cmd/server/          Application entrypoint
│   ├── internal/api/        HTTP handlers and middleware
│   ├── internal/config/     Environment configuration
│   ├── internal/database/   Connection and migrations
│   ├── internal/models/     GORM models
│   ├── pkg/jwt/             Token generation and validation
│   ├── scripts/             API smoke test
│   ├── Dockerfile
│   └── go.mod
├── frontend/
│   ├── app/                 Next.js App Router
│   ├── components/          React components
│   ├── context/             React context providers
│   ├── hooks/               Custom hooks
│   ├── lib/                 API client and utilities
│   └── package.json
├── docs/                    Architecture and API documentation
├── .github/                 CI and issue templates
├── ARCHITECTURE.md
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── SECURITY.md
└── docker-compose.yml
```

## Quick Start

### Prerequisites

- Docker and Docker Compose
- Go 1.26 or newer for local backend development
- Node.js 22 or newer and npm for local frontend development

### Start with Docker

```bash
git clone https://github.com/Nithwin/exam-portal.git
cd exam-portal
docker compose up -d
```

Services:

| Service | Address |
| ------- | ------- |
| API | http://localhost:8080 |
| API health | http://localhost:8080/healthz |
| PostgreSQL | localhost:5433 |
| Redis | localhost:6380 |

The compose file seeds an administrator on first startup using the
`SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` variables. The defaults are for local
development only; change them before deploying.

### Run the Backend Locally

```bash
cd backend
cp .env.example .env
go run ./cmd/server
```

### Run the Frontend Locally

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000.

## Configuration

### Backend

Configuration is read from environment variables and an optional `backend/.env`
file. See `backend/.env.example`.

| Variable | Default | Description |
| -------- | ------- | ----------- |
| `PORT` | `8080` | HTTP listen port |
| `DB_HOST` | `127.0.0.1` | PostgreSQL host |
| `DB_PORT` | `5433` | PostgreSQL port |
| `DB_USER` | `postgres` | Database user |
| `DB_PASSWORD` | `postgres` | Database password |
| `DB_NAME` | `examportal` | Database name |
| `DB_SSLMODE` | `disable` | PostgreSQL SSL mode |
| `JWT_SECRET` | development value | Signing secret for tokens |
| `UPLOADS_DIR` | `./uploads` | Asset upload directory |
| `CORS_ORIGINS` | local origins | Comma-separated allowed origins |
| `REDIS_ADDR` | `127.0.0.1:6380` | Redis address for rate limiting, locks and idempotency |
| `REDIS_URL` | empty | Optional redis:// URL that overrides REDIS_ADDR |
| `REDIS_PASSWORD` | empty | Optional Redis password |
| `REDIS_DB` | `0` | Redis database index |
| `SEED_ADMIN_EMAIL` | empty | Optional bootstrap administrator email |
| `SEED_ADMIN_PASSWORD` | empty | Optional bootstrap administrator password |

### Frontend

| Variable | Description |
| -------- | ----------- |
| `NEXT_PUBLIC_API_BASE_URL` | API base URL, for example `http://localhost:8080/api/v1` |
| `NEXT_PUBLIC_API_URL` | API origin used by rewrites and socket configuration |
| `NEXT_PUBLIC_USE_API_PROXY` | Enables the Next.js API rewrite in production |
| `ALLOWED_DEV_ORIGINS` | Comma-separated development origins |

## API

The API is mounted at `/api/v1`. A compatibility mount at `/api` is also
available for older clients.

```text
Authorization: Bearer <access_token>
```

Primary route groups:

| Group | Base path |
| ----- | --------- |
| Authentication | `/api/v1/auth` |
| Users | `/api/v1/users` |
| Student exams and attempts | `/api/v1/student` |
| Admin exams and questions | `/api/v1/admin` |
| Grading and execution | `/api/v1/grading`, `/api/v1/execution` |
| Proctoring | `/api/v1/proctoring` |
| Analytics | `/api/v1/admin/analytics`, `/api/v1/student/analytics` |
| Points and redemption | `/api/v1/student/points`, `/api/v1/student/redeem` |
| Notifications | `/api/v1/notifications` |
| Reports | `/api/v1/reports` |
| LeetCode | `/api/v1/leetcode` |
| Templates | `/api/v1/admin/templates` |
| Health | `/healthz`, `/api/v1/healthz` |

Errors use a consistent shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Descriptive message"
  }
}
```

See `docs/05_API_SPECIFICATION.md` and `backend/scripts/smoke_test.py` for the
current endpoint surface.

## Database

The schema is defined by GORM models in `backend/internal/models/models.go` and
created automatically on startup with `AutoMigrate`. Composite unique indexes and
the legacy refresh token table migration are handled in
`backend/internal/database/database.go`.

The database starts empty. Create an administrator with the seed environment
variables or by promoting a registered user in the database.

## Code Execution

The API can execute submissions in Python, JavaScript, C, C++, and Java. The
container image installs the required runtimes and compilers.

Execution details:

- Runs in a temporary directory with a timeout
- Compares trimmed standard output against expected output
- Supports visible and hidden test cases
- Returns per-test case results for the UI

The current implementation uses a constrained local process. For production use
with untrusted code, place execution inside a dedicated container or VM boundary.

## Testing

### Backend

```bash
cd backend
go build ./...
go vet ./...
```

End-to-end API smoke test:

```bash
docker compose up -d
python3 backend/scripts/smoke_test.py
```

The smoke test exercises authenticated and administrative flows across auth,
exams, questions, sections, attempts, grading, analytics, points, redemption,
proctoring, reports, rubrics, templates, assets, exports, and code execution.

### Frontend

```bash
cd frontend
npx tsc --noEmit
npx vitest run
npm run lint
npm run build
```

## Deployment

### Docker Compose

```bash
docker compose up -d --build
```

### Environment

Set production values before deployment:

- A strong `JWT_SECRET`
- Non-default database credentials
- A restrictive `CORS_ORIGINS`
- Seed administrator credentials only for initial bootstrap, then remove them
- TLS termination at a reverse proxy

### Reverse Proxy

Proxy the frontend on port 3000 and the API on port 8080. Preserve the
`Authorization` header and forward client IP information if rate limiting is
enabled.

## Project Status

Implemented:

- Authentication and authorization
- Exam, question, section, attempt, and grading workflows
- Analytics, points, redemption, reports, proctoring, templates, and assets
- Excel export and code execution

Planned or intentionally simplified:

- Real-time WebSocket transport for notifications and monitoring. Events are
  persisted in the database; the frontend socket transport remains disabled.
- External AI provider integration. The generation endpoint currently returns a
  deterministic fallback question set.
- Per-submission container isolation for code execution.
- Email delivery for notifications.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](./CONTRIBUTING.md) for setup,
coding standards, testing, and pull request guidance.

All participants must follow the [Code of Conduct](./CODE_OF_CONDUCT.md).

## Security

Report vulnerabilities privately according to [SECURITY.md](./SECURITY.md). Do
not open public issues for security problems.

## License

This project is licensed under the [MIT License](./LICENSE).

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [docs/01_PROJECT_OVERVIEW.md](./docs/01_PROJECT_OVERVIEW.md)
- [docs/02_BACKEND_PLAN.md](./docs/02_BACKEND_PLAN.md)
- [docs/03_CODE_EXECUTOR_PLAN.md](./docs/03_CODE_EXECUTOR_PLAN.md)
- [docs/04_DATABASE_SCHEMA.md](./docs/04_DATABASE_SCHEMA.md)
- [docs/05_API_SPECIFICATION.md](./docs/05_API_SPECIFICATION.md)
- [docs/06_TECH_DECISIONS.md](./docs/06_TECH_DECISIONS.md)
- [docs/07_BACKEND_BUILD_GUIDE.md](./docs/07_BACKEND_BUILD_GUIDE.md)
- [CHANGELOG.md](./CHANGELOG.md)
