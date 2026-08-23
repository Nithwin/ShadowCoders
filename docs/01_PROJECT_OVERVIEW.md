# exam-portal — Master Project Overview

> **Status:** Active Development | **Stack:** Go + Next.js 14 + PostgreSQL + Redis + Docker

---

## 🎯 Project Goal

A high-performance, multi-tenant online exam and placement training platform for engineering colleges.
Built to be self-hosted OR deployed as a SaaS product.

---

## 📁 Repository Structure

```
exam-portal/
├── backend/           ← Go REST API server (main backend)
├── code-executor/     ← Standalone Go code execution microservice
├── frontend/          ← Next.js 14 student + admin portal
├── backend-legacy/    ← Legacy Node.js reference (DO NOT RUN, reference only)
├── dsa_questions.json ← DSA question seed data
├── docs/              ← All planning and architecture documents
│   ├── 01_PROJECT_OVERVIEW.md       ← This file
│   ├── 02_BACKEND_PLAN.md           ← Go backend detailed plan
│   ├── 03_CODE_EXECUTOR_PLAN.md     ← Code execution service plan
│   ├── 04_DATABASE_SCHEMA.md        ← PostgreSQL schema design
│   ├── 05_API_REFERENCE.md          ← All API endpoints reference
│   └── 06_TECH_DECISIONS.md         ← Technology choices explained
└── README.md          ← Public-facing README
```

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────┐
│              Next.js 14 Frontend                │
│    (Admin Portal + Student Exam Interface)      │
└────────────────────┬────────────────────────────┘
                     │ HTTP REST
                     ▼
┌─────────────────────────────────────────────────┐
│         Go Backend API  :8080                   │
│  Gin + GORM + JWT + Redis Cache                 │
│  Auth | Exams | Attempts | Proctoring           │
│  Grading | Users | Points | Notifications       │
└──────────┬──────────────────────────────────────┘
           │ Redis Queue (Asynq)
           ▼
┌─────────────────────────────────────────────────┐
│     Code Executor Service  :9090                │
│  Go HTTP Server + Docker Sandbox + Redis        │
│  Runs on multiple devices → Load balanced       │
│  Each device picks jobs from shared Redis queue │
└─────────────────────────────────────────────────┘
           │
           ▼
┌─────────────────────────────────────────────────┐
│         PostgreSQL Database                     │
│  Single DB with multi-tenant isolation          │
└─────────────────────────────────────────────────┘
```

---

## 🧩 Service Breakdown

| Service | Port | Language | Role |
|---|---|---|---|
| **frontend** | 3000 | Next.js 14 | Admin + Student UI |
| **backend** | 8080 | Go | Main REST API + business logic |
| **code-executor** | 9090 | Go | Sandboxed code runner |
| **PostgreSQL** | 5432 | — | Relational data store |
| **Redis** | 6379 | — | Job queue + caching + rate limiting |

---

## 🛠️ Tech Stack Summary

| Concern | Tool | Why |
|---|---|---|
| **Go Web Framework** | Gin | Most popular, battle-tested, fast |
| **Database ORM** | GORM | Prisma-like for Go; automatic migrations |
| **Migrations** | golang-migrate | SQL migration files with version control |
| **Auth** | JWT (golang-jwt/jwt) | Stateless, scalable |
| **Password Hashing** | bcrypt | Secure, standard |
| **Job Queue** | Asynq (Redis-based) | Like BullMQ but for Go |
| **Caching** | go-redis | Rate limiting, session cache |
| **Code Sandbox** | Docker SDK for Go | Spin up isolated containers |
| **Config** | Viper | 12-factor app configuration |
| **Logging** | Zap (Uber) | Structured, performant logging |
| **Validation** | go-playground/validator | Request body validation |
| **Testing** | testify + httptest | Unit + integration tests |
| **Containerization** | Docker + Docker Compose | Dev and prod environments |
| **Orchestration** | Kubernetes (future) | Scale code-executor pods |

---

## 🔐 License

**Proprietary — All Rights Reserved**

This is a private commercial product. No open-source license applies.
See `LICENSE` for full proprietary notice.
