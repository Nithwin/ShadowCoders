# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Open-source governance files: MIT license, code of conduct, contribution guide,
  security policy, issue templates, pull request template, and CI workflow.

### Changed

- Documentation rewritten for the Go backend and current toolchain.

### Removed

- Legacy Node.js backend.
- Unused DSA seed fixture.

## [2.2.0] - 2026-12-07

### Added

- Full Go backend on chi and net/http with GORM and PostgreSQL.
- JWT authentication with SHA-256 hashed refresh tokens and role-based access.
- Exam, question, section, attempt, grading, analytics, points, redeem, report,
  proctoring, rubric, template, asset, notification, LeetCode, and adaptive APIs.
- Excel export for exam results.
- Docker image and Compose service for the backend.
- End-to-end API smoke test covering the full route surface.

### Changed

- Frontend upgraded to Next.js 16, React 19, TypeScript 6, Tailwind 4.3,
  Vitest 5, and ESLint 10.
- Tooling migrated to flat ESLint configuration and the native Vite tsconfig
  path resolver.

### Removed

- Express, Prisma, BullMQ, and the legacy backend workspace.

## [2.1.0] - 2026-01-15

### Added

- Stability and security improvements across the exam flow.

## [1.0.0]

- Initial platform release.
