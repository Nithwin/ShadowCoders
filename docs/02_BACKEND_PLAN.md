# Backend Plan and Structure

> Service: `backend/`
> Port: `8080`
> Language: Go 1.26
> HTTP layer: chi v5 on net/http
> ORM: GORM 1.31
> Database: PostgreSQL 16

## Design Choice

The backend is a modular monolith. All domain handlers run in one process and one
deployment unit. Packages are separated by responsibility rather than by network
boundaries.

This keeps development and debugging simple while preserving clear internal
interfaces. Services can be extracted later if a component needs independent
scaling.

## Package Layout

```text
backend/
├── cmd/server/
│   └── main.go              Process startup, migration, graceful shutdown
├── internal/
│   ├── api/
│   │   ├── server.go        Router, middleware, route registration
│   │   ├── helpers.go       JSON helpers, pagination, context accessors
│   │   ├── auth.go          Authentication and profile handlers
│   │   ├── users.go         User management and notifications
│   │   ├── exams.go         Exam CRUD, assignment, export
│   │   ├── questions_sections.go
│   │   ├── attempts.go      Attempt lifecycle and grading
│   │   ├── analytics.go     Statistics, insights, leaderboards
│   │   ├── points_redeem.go
│   │   ├── proctoring_reports.go
│   │   ├── rubrics_evaluations.go
│   │   ├── templates_assets.go
│   │   └── misc.go          Code execution, AI fallback, LeetCode, system
│   ├── config/
│   │   └── config.go        Environment loading
│   ├── database/
│   │   └── database.go      Connection, AutoMigrate, indexes
│   └── models/
│       └── models.go        GORM models and JSON column type
├── pkg/
│   └── jwt/
│       └── jwt.go           Access and refresh token handling
├── scripts/
│   └── smoke_test.py        End-to-end API verification
├── Dockerfile
├── go.mod
└── .env.example
```

## Middleware Chain

1. Request ID
2. Real client IP
3. Panic recovery
4. Structured request logging
5. CORS
6. Request timeout of 30 seconds
7. Fixed-window rate limiting of 100 requests per 15 minutes per client
8. Bearer token authentication
9. Staff and admin role checks

Attempt and proctoring routes are exempt from rate limiting so active exams are
not throttled.

## API Groups

| Group | Base path | Notes |
| ----- | --------- | ----- |
| Authentication | `/api/v1/auth` | Login, refresh, logout, profile |
| Users | `/api/v1/users` | Staff and admin access |
| Student exams | `/api/v1/student/exams` | Assigned exams and start attempts |
| Student attempts | `/api/v1/student/attempts` | Responses, submission, results |
| Admin exams | `/api/v1/admin/exams` | Authoring, assignment, publishing |
| Admin questions | `/api/v1/admin/questions` | Update and delete |
| Admin sections | `/api/v1/admin/sections` | Section questions and ordering |
| Admin attempts | `/api/v1/admin/attempts` | Monitoring and intervention |
| Grading | `/api/v1/grading` | Essay grading and overrides |
| Execution | `/api/v1/execution` | Generic code execution |
| Proctoring | `/api/v1/proctoring` | Events and statistics |
| Analytics | `/api/v1/admin/analytics`, `/api/v1/student/analytics` | Reporting |
| Notifications | `/api/v1/notifications` | List and mark read |
| Points | `/api/v1/student/points` | Balance and history |
| Redemption | `/api/v1/student/redeem`, `/api/v1/admin/redeem` | Catalog and orders |
| Reports | `/api/v1/reports` | Question reports |
| Rubrics | `/api/v1/admin/rubrics` | Reusable grading criteria |
| Templates | `/api/v1/admin/templates` | Exam structures |
| Assets | `/api/v1/admin/assets`, `/api/v1/student/assets` | File uploads |
| LeetCode | `/api/v1/leetcode` | Sync and stored statistics |
| Adaptive | `/api/v1/adaptive` | Dynamic exam next question |
| Health | `/healthz`, `/api/v1/healthz` | Database connectivity |

The compatibility mount `/api` mirrors `/api/v1`.

## Dependencies

```go
require (
    github.com/go-chi/chi/v5
    github.com/golang-jwt/jwt/v5
    github.com/google/uuid
    github.com/joho/godotenv
    github.com/lib/pq
    github.com/xuri/excelize/v2
    golang.org/x/crypto
    gorm.io/driver/postgres
    gorm.io/gorm
)
```

## Data and Transactions

- GORM models define the schema and `AutoMigrate` applies it at startup.
- Composite unique indexes enforce attempt, response, section link, attempt
  section, and dynamic session identity.
- Grading, submission, redemption, and evaluation actions run inside database
  transactions.
- JSON fields use `jsonb`; list fields use PostgreSQL arrays.

## Authentication

- Access tokens are JWTs valid for three hours.
- Refresh tokens are signed JWTs valid for seven days.
- Only the SHA-256 hash of a refresh token is stored.
- Refresh tokens are sent in an `httpOnly` cookie named `refreshToken`.
- Passwords are hashed with bcrypt.

## Build Order Used

1. Configuration and database connection
2. Models and migration
3. Authentication and middleware
4. Users and settings
5. Exams, questions, and sections
6. Attempts and grading
7. Analytics and leaderboards
8. Points, redemption, and notifications
9. Proctoring, reports, rubrics, and evaluations
10. Templates, assets, export, and code execution

## Related Documents

- `docs/04_DATABASE_SCHEMA.md`
- `docs/05_API_SPECIFICATION.md`
- `docs/06_TECH_DECISIONS.md`
- `docs/07_BACKEND_BUILD_GUIDE.md`
