# Contributing to ShadowCoders

Thank you for your interest in improving ShadowCoders. This document explains how
to set up the project, submit changes, and follow the project's conventions.

## Code of Conduct

All participants are expected to follow the [Code of Conduct](./CODE_OF_CONDUCT.md).
By participating, you agree to uphold a respectful and harassment-free community.

## Ways to Contribute

- Report bugs using the bug report issue template.
- Suggest features using the feature request template.
- Improve documentation, tests, or developer tooling.
- Submit pull requests for bug fixes, features, or refactoring.

## Development Setup

### Prerequisites

- Go 1.26 or newer
- Node.js 22 or newer and npm
- Docker and Docker Compose
- PostgreSQL 16 (provided by Docker Compose)
- Redis 7 (optional, provided by Docker Compose)

### Start the stack

```bash
docker compose up -d
```

The API is available at `http://localhost:8080` and the frontend at
`http://localhost:3000` when the frontend dev server is running.

### Run the backend locally

```bash
cd backend
cp .env.example .env
go run ./cmd/server
```

### Run the frontend locally

```bash
cd frontend
npm install
npm run dev
```

## Project Layout

```text
backend/       Go API (chi + net/http + GORM)
frontend/      Next.js application
docs/          Architecture, API, schema, and planning documents
```

## Coding Standards

### Go

- Run `gofmt -w .` before committing.
- Run `go vet ./...` and `go build ./...`.
- Prefer small, focused handlers and helpers.
- Return consistent JSON errors in the form
  `{"error":{"code":"...","message":"..."}}`.
- Keep SQL access inside the API/data layer; avoid ad-hoc queries in handlers.

### TypeScript and React

- Run `npm run lint` and `npx tsc --noEmit`.
- Follow the existing Next.js App Router structure.
- Prefer typed API responses and explicit error handling.

## Testing

Backend:

```bash
cd backend
go build ./...
go vet ./...
```

End-to-end API smoke test (requires the Docker stack and seeded admin):

```bash
python3 backend/scripts/smoke_test.py
```

Frontend:

```bash
cd frontend
npx tsc --noEmit
npx vitest run
npm run build
```

## Commit Messages

Use clear, imperative messages. Conventional Commits are recommended:

```text
feat: add exam assignment by cohort
fix: handle expired refresh tokens
docs: update API reference
test: cover attempt submission
chore: upgrade dependencies
```

## Pull Requests

1. Fork the repository and create a topic branch.
2. Keep changes focused and scoped to one concern.
3. Add or update tests when behavior changes.
4. Update documentation when public behavior changes.
5. Ensure CI passes before requesting review.
6. Describe the motivation, approach, and any migration notes in the PR.

## Security

Do not report security vulnerabilities in public issues. Follow the process in
[SECURITY.md](./SECURITY.md).

## License

By contributing, you agree that your contributions are licensed under the
[MIT License](./LICENSE).
