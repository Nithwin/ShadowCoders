# 02 — Go Backend API Server Plan

> **Service:** `backend/`  
> **Port:** `8080`  
> **Language:** Go 1.22+  
> **HTTP Layer:** `net/http` + `http.ServeMux`  
> **ORM:** GORM (primary) + sqlc (analytics)  
> **Database:** PostgreSQL  

---

## ❓ Technology Decision Answers

### 1. `net/http` vs a Framework?

Both are valid. The choice depends on your goal:

| Option | Verdict | Use When |
|---|---|---|
| **`net/http` (stdlib)** | ✅ **This project** | Learning Go deeply + owning your stack. Go 1.22+ ServeMux has method+path routing built-in. |
| Gin | ✅ Valid alternative | Shipping a commercial MVP as fast as possible. Convenient, less boilerplate. |
| Chi | ✅ Also good | Same philosophy as `net/http` — thin wrapper, pure stdlib compatibility |
| Fiber | ⚠️ Skip | Built on `fasthttp`, not stdlib compatible, different interface entirely |

**Decision: `net/http` + `http.ServeMux`** — because your goal is learning Go deeply AND building a product. If the goal were "ship in 2 weeks," Gin would be more tempting.

```go
// Modern Go 1.22+ routing — no framework needed
mux := http.NewServeMux()
mux.HandleFunc("GET /api/v1/exams",        listExams)
mux.HandleFunc("POST /api/v1/exams",       createExam)
mux.HandleFunc("GET /api/v1/exams/{id}",   getExam)   // path params built-in
mux.HandleFunc("DELETE /api/v1/exams/{id}", deleteExam)

// Reading path param
func getExam(w http.ResponseWriter, r *http.Request) {
    id := r.PathValue("id")
}

// Middleware — this IS how it works, not 1000 lines
func AuthMiddleware(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        // validate JWT...
        next.ServeHTTP(w, r)
    })
}
```

> See `docs/06_TECH_DECISIONS.md` for full reasoning.

---

### 2. ORM: GORM or sqlc?

**The choice depends on what you're optimizing for:**

| Tool | Best When | Tradeoffs |
|---|---|---|
| **GORM** | Rapid development, Prisma-like mental model, complex relationships | Reflection-based, less explicit SQL |
| **sqlc** | SQL mastery, compile-time safety, max performance | You write every query manually, no auto-migration |
| **Hybrid** | ✅ Best of both | GORM for CRUD + sqlc for analytics queries |

**Decision for this project: GORM as primary + sqlc for complex queries.**

Why GORM first:
- You know Prisma's API → GORM maps directly (`Preload` = `include`, `Where` = `where`, `Transaction` = `$transaction`)
- `db.AutoMigrate()` in dev keeps iteration fast
- Clean transactions for grading logic

When you add sqlc:
- Dashboard aggregation queries (avg scores, pass rates, score distributions)
- Any query where GORM's generated SQL feels uncontrollable

```go
// GORM — familiar if you know Prisma
db.Where("status = ?", "PUBLISHED").
   Preload("Sections.SectionQuestions.Question").
   Find(&exams)

// GORM transaction — atomic grading
db.Transaction(func(tx *gorm.DB) error {
    tx.Save(&attempt)
    tx.CreateInBatches(&responses, 100)
    tx.Model(&user).Update("points", gorm.Expr("points + ?", earned))
    return nil
})
```

---

### 3. PostgreSQL or MongoDB?
**PostgreSQL — 100%, do not switch.**

Your data is **highly relational**: Users → Exams → Sections → Questions → Attempts → Responses.
- Foreign key constraints (data integrity — critical for exam grading)
- JOINs and aggregations (analytics dashboards)
- Transactions (attempt grading must be atomic)
- Row-Level Security (multi-tenancy ready)

---

## 🏗️ Architecture: Modular Monolith

> **Important design decision:** The `backend/` is a **modular monolith**, NOT a collection of microservices.

### What Modular Monolith Means

All domain modules (`auth`, `exam`, `attempt`, `proctoring`, etc.) live in **one Go binary, one process, one deployment**. They are separated by clean package boundaries internally — but they are NOT separate HTTP services.

```
❌ Wrong (premature microservices):
  auth-service :8081
  exam-service :8082
  attempt-service :8083
  → complex inter-service calls, harder to develop, no benefit yet

✅ Right (modular monolith):
  backend :8080
  ├── internal/auth/        ← clean module
  ├── internal/exam/        ← clean module
  ├── internal/attempt/     ← clean module
  └── internal/proctoring/  ← clean module
  → one process, clean boundaries, extract later if needed
```

### Why Modular Monolith First?

- **Simpler to develop:** One process to run, one database connection, no inter-service network calls
- **Easier to debug:** One log stream, one debugger, one `go run`
- **Refactor freely:** Internal package boundaries can be changed without breaking external contracts
- **Extract when needed:** If `analytics` or `notifications` ever need to scale independently, extract them then — not now

### The One Exception: `code-executor`

`code-executor` is a separate service from day one — and that's justified:
- **Security:** Untrusted student code cannot run in the same process as auth + DB
- **Isolation:** A runaway program crashing the executor must not crash the API
- **Natural boundary:** It has one job, clean HTTP interface, independently deployable

This is NOT premature microservices — it's a genuine security boundary.

---

## 📁 Backend Folder Structure (Modular Monolith)

```
backend/
├── cmd/
│   └── server/
│       └── main.go              ← Entry point: wire all modules, start server
├── internal/
│   ├── auth/
│   │   ├── handler.go           ← HTTP handlers
│   │   ├── service.go           ← Business logic
│   │   ├── repo.go              ← DB queries
│   │   ├── middleware.go        ← JWT auth middleware
│   │   └── model.go             ← GORM model
│   ├── user/
│   │   ├── handler.go
│   │   ├── service.go
│   │   ├── repo.go
│   │   └── model.go
│   ├── exam/
│   │   ├── handler.go
│   │   ├── service.go
│   │   ├── repo.go
│   │   └── model.go
│   ├── section/
│   │   ├── handler.go
│   │   ├── service.go
│   │   └── repo.go
│   ├── question/
│   │   ├── handler.go
│   │   ├── service.go
│   │   └── repo.go
│   ├── attempt/
│   │   ├── handler.go           ← Start, save response, final submit
│   │   ├── service.go           ← Grading logic, score calculation
│   │   └── repo.go
│   ├── proctoring/
│   │   ├── handler.go           ← Log anti-cheat events
│   │   ├── service.go
│   │   └── repo.go
│   ├── points/
│   │   ├── handler.go
│   │   ├── service.go
│   │   └── repo.go
│   ├── notification/
│   │   ├── handler.go
│   │   ├── service.go
│   │   └── repo.go
│   ├── analytics/
│   │   ├── handler.go           ← Dashboard stats, leaderboard, reports
│   │   └── service.go
│   └── execution/
│       ├── handler.go           ← Proxy code run to code-executor service
│       └── client.go            ← HTTP client → code-executor :9090
├── pkg/
│   ├── config/
│   │   └── config.go            ← Load .env via os.Getenv or envconfig
│   ├── database/
│   │   └── postgres.go          ← GORM connection + AutoMigrate
│   ├── redis/
│   │   └── redis.go             ← go-redis connection
│   ├── jwt/
│   │   └── jwt.go               ← Token generation + validation
│   ├── response/
│   │   └── response.go          ← JSON helpers: JSON(), Error(), Decode()
│   └── middleware/
│       ├── auth.go              ← JWT middleware
│       ├── logging.go           ← Request logging with slog
│       ├── ratelimit.go         ← Redis-based rate limiting
│       └── recovery.go          ← Panic recovery middleware
├── db/
│   └── migrations/              ← golang-migrate SQL files
│       ├── 000001_init.up.sql
│       └── 000001_init.down.sql
├── .env.example
├── Dockerfile
├── go.mod
└── go.sum
```

---

## 📡 Complete API Endpoints

### 🔑 Auth (`/api/v1/auth`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | Admin | Register user (student/staff) |
| `POST` | `/auth/login` | Public | Login → JWT access + refresh token |
| `POST` | `/auth/refresh` | Public | Get new access token with refresh token |
| `POST` | `/auth/logout` | Authenticated | Invalidate refresh token |
| `GET` | `/auth/me` | Authenticated | Get current user profile |

### 👥 Users (`/api/v1/users`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/users` | Admin/Staff | List users (paginated, filter by year/dept/role) |
| `GET` | `/users/{id}` | Admin | Get user details + attempt history |
| `PUT` | `/users/{id}` | Admin | Update user profile |
| `DELETE` | `/users/{id}` | Admin | Delete user |
| `POST` | `/users/bulk` | Admin | Bulk import students (JSON array) |
| `GET` | `/users/leaderboard` | Authenticated | Points leaderboard |

### 📋 Exams (`/api/v1/exams`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/exams` | Student/Staff | List exams available to this student |
| `POST` | `/exams` | Staff/Admin | Create exam draft |
| `GET` | `/exams/{id}` | Authenticated | Exam details with sections |
| `PUT` | `/exams/{id}` | Staff/Admin | Update exam config |
| `DELETE` | `/exams/{id}` | Admin | Delete exam |
| `POST` | `/exams/{id}/publish` | Staff/Admin | Publish exam |
| `POST` | `/exams/{id}/close` | Staff/Admin | Close exam |
| `POST` | `/exams/{id}/assign` | Staff/Admin | Assign exam to cohort |

### 🧩 Sections (`/api/v1/exams/{examId}/sections`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/sections` | Authenticated | List sections for exam |
| `POST` | `/sections` | Staff/Admin | Create section |
| `PUT` | `/sections/{id}` | Staff/Admin | Update section |
| `DELETE` | `/sections/{id}` | Staff/Admin | Delete section |

### ❓ Questions (`/api/v1/questions`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/questions?examId=` | Staff/Admin | List questions in exam |
| `POST` | `/questions` | Staff/Admin | Add question (MCQ/Coding/Essay) |
| `PUT` | `/questions/{id}` | Staff/Admin | Edit question |
| `DELETE` | `/questions/{id}` | Staff/Admin | Delete question |

### 🎯 Attempts (`/api/v1/attempts`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/attempts/start` | Student | Start exam attempt |
| `POST` | `/attempts/{id}/response` | Student | Save/update answer for a question |
| `POST` | `/attempts/{id}/submit` | Student | Final submission + trigger grading |
| `GET` | `/attempts/{id}` | Student/Admin | View attempt state + results |
| `GET` | `/attempts/{id}/review` | Student | Post-submission answer review |

### 🛡️ Proctoring (`/api/v1/proctoring`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/proctoring/event` | Student | Log a violation event |
| `GET` | `/proctoring/{attemptId}` | Admin/Staff | View attempt proctoring timeline |

### 💻 Code Execution Proxy (`/api/v1/execute`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/execute/run` | Student | Run code (proxied to code-executor :9090) |

### 🏆 Points & Rewards (`/api/v1`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/points/history` | Student | My points ledger |
| `GET` | `/redeem/items` | Student | View rewards catalog |
| `POST` | `/redeem/order` | Student | Redeem points for reward |
| `GET` | `/redeem/orders` | Admin | All redemption orders |
| `PUT` | `/redeem/orders/{id}` | Admin | Approve / reject order |

### 📊 Analytics (`/api/v1/analytics`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/analytics/dashboard` | Admin/Staff | Dashboard stats |
| `GET` | `/analytics/exam/{id}` | Admin/Staff | Per-exam analytics |
| `GET` | `/analytics/student/{id}` | Admin/Staff | Per-student history |

### 🔔 Notifications (`/api/v1/notifications`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/notifications` | Authenticated | Get user notifications |
| `PUT` | `/notifications/{id}/read` | Authenticated | Mark as read |

---

## ⚡ Key Go Libraries

```bash
# No web framework — stdlib only for HTTP
go get gorm.io/gorm                          # ORM
go get gorm.io/driver/postgres               # PostgreSQL driver
go get github.com/golang-migrate/migrate/v4  # DB migrations
go get github.com/redis/go-redis/v9          # Redis client
go get github.com/golang-jwt/jwt/v5          # JWT auth
go get golang.org/x/crypto                   # bcrypt password hashing
go get github.com/go-playground/validator/v10 # Request validation
go get github.com/hibiken/asynq              # Redis-based job queue
go get github.com/google/uuid                # UUID generation
# log/slog — stdlib, no install needed
# encoding/json — stdlib, no install needed
# net/http — stdlib, no install needed
```

---

## 🚦 Development Build Order

1. **Foundation** — `pkg/config`, `pkg/database`, `pkg/redis`, `pkg/response`, `pkg/middleware`
2. **Auth** — `internal/auth` — login/register/JWT working end-to-end
3. **Users** — `internal/user` — CRUD with role-based access
4. **Exam Builder** — `internal/exam` + `internal/section` + `internal/question`
5. **Exam Execution** — `internal/attempt` — start → save responses → submit + MCQ grading
6. **Proctoring** — `internal/proctoring` — anti-cheat event logging
7. **Code Execution** — `internal/execution` — proxy to code-executor service
8. **Gamification + Analytics** — `internal/points` + `internal/analytics`
9. **Notifications** — `internal/notification`
