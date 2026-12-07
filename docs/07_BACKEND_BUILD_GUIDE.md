# Backend Build and Run Guide

> Goal: run, verify, and extend the Go backend with a reproducible workflow.

## Prerequisites

- Go 1.26 or newer
- Docker and Docker Compose
- Python 3.10 or newer for the smoke test
- Node.js 22 or newer for the frontend

## Start the Full Stack

```bash
docker compose up -d
```

This starts PostgreSQL, Redis, and the API. The API is available at
`http://localhost:8080`.

Check health:

```bash
curl http://localhost:8080/healthz
```

Expected response:

```json
{"status":"healthy","database":{"connected":true}}
```

## Run the API Locally

```bash
cd backend
cp .env.example .env
go run ./cmd/server
```

Configuration is read from `.env` and the process environment. At minimum, set a
strong `JWT_SECRET` and valid `DB_*` values.

## Build

```bash
cd backend
go build ./...
```

Build a standalone binary:

```bash
go build -o exam-api ./cmd/server
```

## Formatting and Static Checks

```bash
gofmt -w .
go vet ./...
```

CI fails when `gofmt -l .` reports files.

## Database

The schema is created automatically at startup by GORM `AutoMigrate`. There is no
separate migration command.

To reset local data:

```bash
docker compose down -v
docker compose up -d
```

This removes the PostgreSQL volume and creates a clean database.

## Seed an Administrator

Set the following before the first start:

```env
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=admin123
```

The seed runs only when the email does not already exist. Change the credentials
before production deployment.

## Smoke Test

The smoke test requires a running API and the seeded administrator.

```bash
python3 backend/scripts/smoke_test.py
```

It exercises authentication, exams, questions, sections, attempts, grading,
analytics, points, redemption, proctoring, reports, rubrics, templates, assets,
exports, and code execution.

Expected output:

```text
TOTAL 104  PASS 104  FAIL 0
ALL ENDPOINT CHECKS PASSED
```

## Frontend Development

```bash
cd frontend
npm install
npm run dev
```

The API base URL defaults to `http://localhost:8080/api/v1`. Override it with
`NEXT_PUBLIC_API_BASE_URL`.

## Frontend Checks

```bash
cd frontend
npx tsc --noEmit
npx vitest run
npm run lint
npm run build
```

## Docker Image

Build the backend image:

```bash
docker compose build backend
```

Run only the backend and database:

```bash
docker compose up -d postgres backend
```

The runtime image includes Python, Node.js, gcc, g++, and OpenJDK for code
execution.

## Adding an Endpoint

1. Add a handler method on `Server` in `backend/internal/api`.
2. Register the route in `backend/internal/api/server.go`.
3. Reuse `writeJSON`, `writeError`, `decodeJSON`, and pagination helpers.
4. Protect authenticated routes with the existing middleware groups.
5. Run `go build ./...`, `go vet ./...`, and the smoke test.
6. Update `docs/05_API_SPECIFICATION.md`.

## Adding a Model

1. Define the struct in `backend/internal/models/models.go`.
2. Add it to `AllModels` for AutoMigrate.
3. Add indexes or constraints in `backend/internal/database/database.go` when
   needed.
4. Restart the API to apply the schema.
5. Update `docs/04_DATABASE_SCHEMA.md`.

## Troubleshooting

### Database connection refused

- Confirm PostgreSQL is running: `docker compose ps`.
- Confirm the host and port. Compose exposes `5433` on the host and `5432` inside
  the network.
- Inside Compose, `DB_HOST` must be `postgres`.

### Migration fails on an old volume

The repository previously used a different schema. For local development, remove
the volume:

```bash
docker compose down -v
docker compose up -d
```

### Port already in use

Change the host port mapping in `docker-compose.yml` or stop the conflicting
process.

### Code execution fails

- Confirm the language toolchain exists in the container.
- Check the timeout.
- Review `compileOutput` in the response.

### CORS errors

Add the frontend origin to `CORS_ORIGINS` and restart the API.

## Related Documents

- `docs/02_BACKEND_PLAN.md`
- `docs/04_DATABASE_SCHEMA.md`
- `docs/05_API_SPECIFICATION.md`
- `docs/06_TECH_DECISIONS.md`
