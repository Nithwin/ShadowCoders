# Technology Decisions

This document records the main technical choices and the reasoning behind them.

## Backend Language: Go

Chosen because:

- Strong standard library for HTTP services
- Simple deployment as a single static binary
- Explicit error handling and predictable concurrency
- Good performance for exam traffic without a large runtime footprint
- Easy containerization

Alternatives:

- Node.js with Express was the previous implementation. It was retired to reduce
  runtime overhead, simplify concurrency, and consolidate the backend in one
  language.
- Python and Ruby were not chosen because of deployment and concurrency tradeoffs.

## HTTP Router: chi

Chosen because:

- Thin wrapper compatible with `net/http`
- Standard middleware interface
- Route groups and URL parameters without a large framework
- Easy to test with `httptest`

Alternatives:

- Standard `http.ServeMux` is capable, but chi provides cleaner grouping and
  middleware composition.
- Gin is productive but introduces its own context and middleware ecosystem.
- Fiber is fast but uses `fasthttp` and is not compatible with the standard
  library.

## ORM: GORM

Chosen because:

- Model-driven schema and automatic migration suit a fast-moving project
- Transactions cover grading, submission, and redemption workflows
- Reasonable support for PostgreSQL JSON and array types
- Familiar to developers coming from Prisma

Alternatives:

- Prisma is a Node.js tool and does not fit a Go service.
- sqlc offers compile-time SQL safety but requires handwritten queries and a
  separate migration workflow. It remains a good option for future
  high-performance analytics.
- Raw `database/sql` was rejected for the amount of boilerplate it would add.

## Database: PostgreSQL

Chosen because:

- Relational integrity is important for exams and attempts
- Foreign keys and unique constraints protect scoring data
- JSON and array columns cover flexible question payloads
- Strong aggregation support for analytics
- Mature Docker image and operational tooling

Alternatives:

- MongoDB was rejected because the domain is highly relational and requires
  transactional consistency.
- SQLite is suitable for tests but not for concurrent exam traffic.

## Authentication

Access tokens:

- JWTs signed with HMAC-SHA256
- Three-hour lifetime
- Contain user ID and role

Refresh tokens:

- Signed JWTs with a unique token identifier
- Seven-day lifetime
- Stored as SHA-256 hashes, never plaintext
- Delivered in an `httpOnly` cookie

Passwords:

- bcrypt with the default cost

Why SHA-256 for refresh tokens:

- bcrypt has a 72-byte input limit and rejects longer inputs. Refresh JWTs exceed
  that limit, which caused empty hashes in the earlier implementation.
- SHA-256 is appropriate here because refresh tokens already have high entropy.
  Password hashing still uses bcrypt.

Why not sessions:

- Stateless access tokens avoid a session store and fit the API-first frontend.
- Refresh token rows allow logout and revocation.

## Frontend: Next.js 16 with React 19

Chosen because:

- App Router supports nested layouts for student and admin areas
- Server rendering improves first load
- Strong TypeScript integration
- Mature ecosystem for forms, charts, and editors

## TypeScript 6

Chosen because:

- Type safety across API boundaries
- Better tooling and refactoring
- Compatible with the upgraded ESLint and Next.js toolchain

TypeScript 7 was not used because `typescript-eslint`, which `eslint-config-next`
depends on, does not support it yet.

## Styling: Tailwind CSS 4

Chosen because:

- Fast iteration with utility classes
- Consistent spacing and color scale
- Small runtime overhead
- Works well with component variants

## Components: Radix UI and Headless UI

Chosen because:

- Accessible primitives
- Unstyled so the design system stays consistent
- Good keyboard and screen reader behavior

## Validation: Zod on the frontend

Chosen because:

- Shared schema definitions for forms
- Clear error messages
- Strong TypeScript inference

Backend validation is explicit in handlers, which keeps dependencies small and
makes the accepted shape obvious.

## Testing

Backend:

- `go build`, `go vet`, and `gofmt` checks in CI
- End-to-end smoke test against a live stack

Frontend:

- Vitest with Testing Library for unit tests
- Playwright for end-to-end tests
- Type checking and ESLint in CI

## Code Execution

Current:

- Process-level execution with a timeout
- Temporary working directories
- Python, Node, C, C++, and Java

Tradeoff:

- Simple and dependency-free, but not a kernel security boundary.

Future:

- Dedicated executor service with container or VM isolation, resource limits, and
  no network access.

## Containerization: Docker and Compose

Chosen because:

- Reproducible local development
- One command to start PostgreSQL, Redis, and the API
- Multi-stage Go build keeps the runtime image small
- Runtime image includes language toolchains for code execution

## Excel Export: excelize

Chosen because:

- Produces standards-compliant XLSX files
- Pure Go without external services
- Supports formatting and multiple sheets

## Redis

Included in the Compose stack for future queue, cache, and rate limiting work. The
current API does not require Redis, so removing it does not break implemented
features.

## Logging

The backend uses the standard library `log/slog` with key-value records. This
avoids an external dependency while keeping logs structured.

## Configuration

Environment variables are loaded from the process and an optional `.env` file via
`godotenv`. Defaults are provided for local development. Production deployments
should set all secrets explicitly.

## Related Documents

- `docs/02_BACKEND_PLAN.md`
- `docs/04_DATABASE_SCHEMA.md`
- `docs/05_API_SPECIFICATION.md`
- `docs/07_BACKEND_BUILD_GUIDE.md`
