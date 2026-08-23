# 06 — Technology Decisions & Justifications

> Every tool chosen here has a specific reason. This doc explains WHY, not just WHAT.

---

## 🌐 Web Framework: Gin

**Why Gin over plain `net/http`:**
- `net/http` alone requires writing your own router, middleware chain, and JSON binding — 1000+ lines of boilerplate
- Gin gives you all of that in 5 lines
- Used in production by Tencent, ByteDance, and hundreds of Go SaaS companies
- Best performance benchmarks among full-featured frameworks

```go
// Gin example — this is all you need for a full REST endpoint
r := gin.Default()
r.GET("/api/v1/exams", authMiddleware(), examHandler.List)
```

---

## 🗄️ ORM: GORM

**Why GORM over raw SQL / sqlc:**
- GORM is the Prisma of Go — auto migrations, relationships, hooks
- You already know Prisma mental model → GORM feels familiar
- Auto-migration: `db.AutoMigrate(&User{}, &Exam{})` creates tables instantly in dev
- For complex analytics queries where GORM is verbose, drop to raw SQL: `db.Raw("SELECT ...")`

**What GORM gives you:**
- `db.Where("role = ?", "STUDENT").Find(&users)` — type-safe queries
- `db.Preload("Sections.Questions").First(&exam)` — eager loading (like Prisma `include`)
- `db.Save(&user)` — auto insert or update
- `db.Begin()` / `Commit()` / `Rollback()` — transactions

---

## 🗃️ Database: PostgreSQL (not MongoDB)

| Feature Needed | PostgreSQL | MongoDB |
|---|---|---|
| Foreign key constraints | ✅ | ❌ |
| JOINs across tables | ✅ | ❌ (lookups) |
| ACID transactions | ✅ | ✅ (limited) |
| Complex aggregations (analytics) | ✅ | Mediocre |
| Row-Level Security (multi-tenancy) | ✅ | ❌ |
| JSON fields (mixed structured+unstructured) | ✅ JSONB | ✅ native |

**PostgreSQL wins for this use case. MongoDB would be a step backward.**

---

## 📨 Job Queue: Asynq (Redis-based)

**Why Asynq over raw Redis LPUSH/BRPOP:**
- Asynq = like BullMQ (which you know from the legacy backend) but for Go
- Built-in retry, scheduled tasks, priority queues, dead-letter queue
- Web UI available (Asynqmon) to monitor queue health
- Used by Mercari and other production Go services

**What you'll use it for:**
1. Code execution jobs (Student submits → job queued → executor picks up → result saved)
2. Auto-submit cron (expired exams auto-submitted via scheduled task)
3. Email notifications (async, non-blocking)

---

## 🐳 Docker (Code Execution Sandbox)

**Why Docker for sandboxing:**
- Each code submission runs in a completely isolated container
- Container is destroyed immediately after execution
- Resource limits (CPU, RAM, network) prevent any abuse
- Language-specific images: Python, Java, C++, C are pre-configured

**Docker is NOT used as infrastructure for the main backend in dev** — you run Go directly on your machine. Docker is used:
1. Sandbox code execution
2. Run PostgreSQL + Redis locally (`docker compose up`)
3. Build deployable images of backend + code-executor

---

## 🔁 Redis

**Multiple uses of Redis:**

| Use | Library | Details |
|---|---|---|
| **Job Queue** | Asynq | Code execution jobs, scheduled tasks |
| **API Rate Limiting** | go-redis | Prevent exam cheating via API flooding |
| **Response Caching** | go-redis | Cache exam details, leaderboard (1-2 min TTL) |
| **Session Store (optional)** | go-redis | Alternative to JWT for admin sessions |

---

## ☸️ Kubernetes (Future — When You Need Scale)

**Don't start with Kubernetes.** It's complex to set up. Add it when:
- You have 10+ college clients
- Code executor needs to auto-scale during exam periods
- You need zero-downtime deployments

**When you add K8s, you get:**
- Scale `code-executor` pods from 1 to 10 automatically based on Redis queue length
- Rolling deployments with no downtime
- Health checks auto-restart crashed pods
- Great for learning — GKE (Google Kubernetes Engine) has free tier

---

## 📬 Email (Future)

When you need to send exam invites, result emails:
- **Library:** `gopkg.in/gomail.v2` (SMTP) or AWS SES
- **Queue:** Send via Asynq async job (never block an HTTP request to send email)

---

## 🔒 License Decision

**For a private commercial product → Proprietary License**

Do NOT use:
- **MIT** — Allows anyone to copy and use your code freely. Bad for commercial product.
- **GPL** — Forces anyone using your code to open-source their product. Too restrictive.
- **Apache 2.0** — Similar to MIT, permissive.

**Use this in your `LICENSE` file:**
```
Copyright (c) 2026 Nithwin V M. All Rights Reserved.

This software and its source code are proprietary and confidential.
Unauthorized copying, modification, distribution, or use of this software,
in whole or in part, is strictly prohibited without the express written
permission of the copyright owner.
```

**Future option: BSL (Business Source License)**
Used by HashiCorp, MariaDB. You can define: "Free for non-commercial use, 
paid for commercial use after 4 years." This is a good middle ground if you 
ever want to open-source the code later.

---

## 📦 Go Module Initialization

When you start building:
```bash
mkdir backend && cd backend
go mod init github.com/nithwin/exam-portal/backend

mkdir code-executor && cd code-executor
go mod init github.com/nithwin/exam-portal/code-executor
```

Each service is its own Go module — clean separation.
