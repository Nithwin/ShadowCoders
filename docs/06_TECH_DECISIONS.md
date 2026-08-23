# 06 — Technology Decisions & Justifications

> Every tool chosen here has a specific reason. This doc explains WHY, not just WHAT.

---

## 🌐 HTTP Layer: `net/http` (Go Standard Library)

> **Decision updated from original:** Original recommendation was Gin. After evaluation against ChatGPT's analysis, `net/http` is the correct choice for this project and goal.

### Critical Clarification: ORM and HTTP Layer Are INDEPENDENT

```
HTTP layer        → net/http          ← this decision
Routing           → http.ServeMux     ← this decision  
Business logic    → services          ← independent
Database access   → GORM              ← completely independent from HTTP choice
Database          → PostgreSQL
Cache             → Redis
```

You can use GORM with `net/http`. You can use GORM with Gin. They are separate layers with no dependency between them.

---

### Why `net/http` over Gin?

#### 1. Go 1.22+ ServeMux Is Now Fully Capable

Modern `http.ServeMux` supports method+path routing natively — the old argument "Gin is needed for routing" is no longer true:

```go
mux := http.NewServeMux()

mux.HandleFunc("GET /api/v1/exams",        listExams)
mux.HandleFunc("POST /api/v1/exams",       createExam)
mux.HandleFunc("GET /api/v1/exams/{id}",   getExam)    // path params built-in
mux.HandleFunc("PUT /api/v1/exams/{id}",   updateExam)
mux.HandleFunc("DELETE /api/v1/exams/{id}", deleteExam)

// Reading path parameter
func getExam(w http.ResponseWriter, r *http.Request) {
    id := r.PathValue("id")  // Built into Go 1.22 stdlib
}
```

#### 2. You Learn Actual Go HTTP (Best for Your Goal)

With **Gin**, you learn Gin-specific APIs:
```go
c.JSON(), c.Param(), c.ShouldBindJSON(), gin.Context
```

With **`net/http`**, you learn the foundation that every Go framework is built on:
```go
http.Request, http.ResponseWriter, context.Context
// headers, cookies, status codes, middleware chains, timeouts, streaming
```

If you know `net/http` deeply, picking up Gin or any other framework takes one day.  
If you only know Gin, you don't understand what's underneath it.

**Career impact:**
> "I implemented middleware using `http.Handler` wrapping, propagated cancellation with `r.Context()` through DB queries, and configured server read/write timeouts for production."

This demonstrates understanding. "I used Gin" demonstrates framework familiarity.

#### 3. Middleware Still Works — And You'll Understand How

```go
func AuthMiddleware(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        token := r.Header.Get("Authorization")
        // validate JWT, set user in context...
        next.ServeHTTP(w, r)
    })
}

// Compose middleware
handler := AuthMiddleware(LoggingMiddleware(RateLimitMiddleware(mux)))
```

#### 4. Proper Server Configuration

```go
server := &http.Server{
    Addr:              ":8080",
    ReadHeaderTimeout: 5 * time.Second,
    ReadTimeout:       15 * time.Second,
    WriteTimeout:      30 * time.Second,
    IdleTimeout:       60 * time.Second,
    Handler:           mux,
}

// Graceful shutdown on SIGTERM
ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
defer cancel()
server.Shutdown(ctx)
```

#### 5. Less Dependencies

- `net/http` is Go itself — zero external dependency
- No framework version upgrades
- No breaking changes between major framework versions

---

### The Honest Boilerplate Cost

`net/http` requires writing helper infrastructure once (~200 lines total):

```go
// pkg/response/response.go — write once, use everywhere
func JSON(w http.ResponseWriter, status int, data any)    { ... }
func Error(w http.ResponseWriter, status int, msg string) { ... }
func Decode(r *http.Request, dst any) error               { ... }
```

This is the main practical advantage Gin has. But:
- You write it once, own it forever
- It's not 1000 lines — it's ~200 lines of simple helpers
- You understand every line of your infrastructure

**The boilerplate cost is acceptable given the learning and ownership benefits.**

---

### When Gin IS the Better Choice

| Situation | Best Choice |
|---|---|
| "Ship this API in 2 days" | Gin ✅ |
| Team project, everyone knows Gin | Gin ✅ |
| You already know Go HTTP deeply | Gin ✅ |
| Learning Go + building exam-portal product | **`net/http`** ✅ |

---

## 🗄️ ORM: GORM (Primary) + sqlc (Analytics)

### Comparison of Go Data Access Options

| Tool | Type | Best For | Verdict |
|---|---|---|---|
| **GORM** | Full ORM | CRUD, relationships, rapid dev | ✅ **Primary** |
| **sqlc** | SQL → codegen | Complex analytics queries | ✅ **Secondary** |
| **Ent** | Schema-first codegen | Very complex graph schemas | ❌ Overkill now |
| **database/sql** | Raw driver | Maximum control needed | ❌ Too much boilerplate |

### Decision: GORM + sqlc hybrid

```
User/Exam/Attempt CRUD          →  GORM
Dashboard analytics queries     →  sqlc or db.Raw()
```

**Why GORM is right for this project:**
- You know Prisma's mental model → GORM feels natural immediately
- `db.Preload("Sections.Questions")` = Prisma's `include: { sections: { include: { questions: true }}}`
- `db.AutoMigrate(&User{}, &Exam{})` — instant table creation in dev
- Transactions are clean and safe for grading

```go
// GORM — familiar from Prisma
var exams []Exam
db.Where("status = ? AND start_at > ?", "PUBLISHED", time.Now()).
   Preload("Sections").
   Find(&exams)

// GORM transaction (critical: grading must be atomic)
db.Transaction(func(tx *gorm.DB) error {
    if err := tx.Save(&attempt).Error; err != nil { return err }
    if err := tx.Save(&responses).Error; err != nil { return err }
    tx.Model(&user).Update("points", gorm.Expr("points + ?", earned))
    return nil
})
```

**Note on ChatGPT's sqlc recommendation:** sqlc is excellent and worth learning. However, it requires writing raw SQL for every query — no auto-migration, no relationship loading helpers. For a project being built from scratch while learning Go, GORM's productivity advantage is real. Use sqlc for the complex dashboard queries where you need fine-grained SQL control.

---

## 🗃️ Database: PostgreSQL (not MongoDB)

| Feature Needed | PostgreSQL | MongoDB |
|---|---|---|
| Foreign key constraints | ✅ | ❌ |
| JOINs across tables | ✅ | ❌ (lookups only) |
| ACID transactions | ✅ | ✅ (limited) |
| Complex analytics aggregations | ✅ | Mediocre |
| Row-Level Security (multi-tenancy) | ✅ | ❌ |
| JSONB for flexible fields | ✅ | ✅ native |

**PostgreSQL is the correct choice. Your data is highly relational — MongoDB would be a step backward.**

---

## 📊 Logging: `log/slog` (Go Standard Library)

Go 1.21 added `log/slog` — structured logging in stdlib, no external dependency:

```go
slog.Info("exam created", "examId", exam.ID, "title", exam.Title)
slog.Error("grading failed", "attemptId", id, "err", err)
```

JSON output in production:
```json
{"time":"2026-08-23T10:00:00Z","level":"INFO","msg":"exam created","examId":"abc123","title":"Final Year Mock"}
```

---

## 📨 Job Queue: Asynq (Redis-based)

**Asynq = BullMQ equivalent for Go.** Familiar mental model.

**Features:** Built-in retry, scheduled tasks, priority queues, dead-letter queue, Asynqmon web UI.

**Uses in exam-portal:**
1. Code execution jobs → Student submits code → queued → executor picks up → result stored
2. Auto-submit cron → Expired in-progress attempts auto-submitted
3. Email notifications → Never block an HTTP request to send email

---

## 🐳 Docker

| Use | Where |
|---|---|
| **Code sandbox** | `code-executor` — every student code submission runs in a Docker container |
| **Local dev infra** | `docker compose up` for PostgreSQL + Redis locally |
| **Production** | Docker images for `backend` and `code-executor` |

**The Go backend process itself runs natively with `go run` in development — Docker is not used for the API server in dev.**

---

## 🔁 Redis

| Use | Details |
|---|---|
| **Job Queue (Asynq)** | Code execution, auto-submit, email jobs |
| **Rate Limiting** | Prevent API flooding during exams |
| **Caching** | Exam details, leaderboard (1-2 min TTL) |

---

## ☸️ Kubernetes (Future — Not Now)

Add Kubernetes when you have 10+ clients or need auto-scaling during exam peaks.

**What you gain:**
- Scale `code-executor` from 1 → 10 pods via HPA (Horizontal Pod Autoscaler) based on Redis queue depth
- Rolling deployments with zero downtime
- Auto-restart on crash

---

## 📬 Email (Future)

- **Library:** `gopkg.in/gomail.v2` or AWS SES
- **Pattern:** Send via Asynq async job — never block an HTTP response

---

## 🔒 License: Proprietary

```
Copyright (c) 2026 Nithwin V M. All Rights Reserved.

This software and its source code are proprietary and confidential.
Unauthorized copying, modification, distribution, or use of this software,
via any medium, is strictly prohibited without the express written
permission of the copyright owner.
```

---

## 📦 Go Module Initialization

```bash
mkdir backend && cd backend
go mod init github.com/nithwin/exam-portal/backend

mkdir code-executor && cd code-executor
go mod init github.com/nithwin/exam-portal/code-executor
```

Each service is its own Go module — independently buildable, independently deployable.
