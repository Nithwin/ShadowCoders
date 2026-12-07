# Project Overview

> Status: active development
> Stack: Go 1.26, Next.js 16, PostgreSQL 16, Redis 7, Docker

## Goal

ShadowCoders is a self-hostable online examination and placement training
platform for engineering institutions. It supports exam authoring, assigned and
timed attempts, automated and manual grading, proctoring event capture, analytics,
and student reward workflows.

## Repository Structure

```text
exam-portal/
├── backend/           Go REST API server
│   ├── cmd/server/    Process entrypoint
│   ├── internal/      API, config, database, models
│   ├── pkg/jwt/       Token package
│   └── scripts/       Smoke test
├── frontend/          Next.js student and administrator portal
├── docs/              Planning, schema, API, and decision documents
├── .github/           CI and contribution templates
├── docker-compose.yml
├── ARCHITECTURE.md
├── README.md
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── SECURITY.md
└── LICENSE
```

## Architecture Overview

```text
+------------------------------+
| Next.js frontend (port 3000) |
| Student and admin interfaces |
+--------------+---------------+
               | HTTP JSON
               v
+------------------------------+
| Go API (port 8080)           |
| chi + net/http + GORM        |
| Auth, exams, attempts,       |
| grading, analytics, rewards  |
+--------------+---------------+
               |
               v
+------------------------------+
| PostgreSQL 16                |
| Primary data store           |
+------------------------------+
```

Redis runs alongside the stack for optional future queue and cache workloads. The
current API does not require it.

## Services

| Service | Port | Language | Role |
| ------- | ---- | -------- | ---- |
| frontend | 3000 | Next.js 16 | Student and administrator UI |
| backend | 8080 | Go 1.26 | REST API and business logic |
| postgres | 5433 host, 5432 container | PostgreSQL 16 | Relational data store |
| redis | 6380 host, 6379 container | Redis 7 | Optional cache and queue capacity |

## Technology Summary

| Concern | Tool | Reason |
| ------- | ---- | ------ |
| HTTP router | chi v5 | Thin router with net/http compatibility |
| ORM | GORM 1.31 | Model-driven development and automatic migrations |
| Database | PostgreSQL 16 | Relational integrity, JSON support, transactions |
| Authentication | JWT and bcrypt | Stateless access tokens and strong password hashing |
| Refresh tokens | JWT plus SHA-256 hash storage | Rotation-friendly and safe against database leaks |
| Excel export | excelize | Standards-compliant XLSX generation |
| Frontend | Next.js 16 and React 19 | App Router, server rendering, modern React |
| Language | TypeScript 6 | Type safety across the frontend |
| Styling | Tailwind CSS 4 | Utility-first styling |
| Unit tests | Vitest 5 | Fast frontend test runner |
| Containerization | Docker and Compose | Reproducible development and deployment |

## Implemented Capabilities

- Authentication and role-based authorization
- Exam, section, question, and assignment management
- Standard and dynamic exam attempts
- Automated multiple choice and coding grading
- Manual evaluation and re-evaluation
- Analytics and leaderboards
- Points, redemption, and notifications
- Proctoring event capture
- Templates, assets, reports, and Excel export
- LeetCode statistics sync
- Health checks and structured logging

## Planned or Simplified

- WebSocket transport for live monitoring and notifications
- External AI provider integration
- Per-submission container isolation for code execution
- Email delivery

## License

MIT. See `LICENSE`.
