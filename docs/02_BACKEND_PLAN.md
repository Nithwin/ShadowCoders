# 02 — Go Backend API Server Plan

> **Service:** `backend/`  
> **Port:** `8080`  
> **Language:** Go 1.22+  
> **HTTP Layer:** `net/http` + `http.ServeMux`  
> **ORM:** GORM + golang-migrate  
> **Database:** PostgreSQL  

---

## ❓ Technology Decision Answers

### 1. `net/http` vs a Framework?
**Use `net/http`.** Here's why:

| Option | Verdict | Reason |
|---|---|---|
| **`net/http` (stdlib)** | ✅ **Best for this project** | Go 1.22+ ServeMux supports method+path routing. You learn the real foundation. Fewer dependencies. |
| Gin | ✅ Valid alternative | Great for shipping fast, but you learn Gin's API, not Go's HTTP model |
| Fiber | ⚠️ Skip for now | Non-standard `fasthttp` underneath, not stdlib compatible |
| Chi | ✅ Also good | Thin wrapper over `net/http`, same philosophy |

**Decision: `net/http` + `http.ServeMux`** — teaches real Go HTTP, Go 1.22 routing is fully capable, no framework lock-in.

> See `docs/06_TECH_DECISIONS.md` for full reasoning.

### 2. ORM or Raw SQL?
**Use GORM for general queries + sqlc for complex analytics.**

| Option | Verdict | Use When |
|---|---|---|
| **GORM** | ✅ Primary ORM | Auth, user management, exam CRUD — standard operations |
| `sqlc` | ✅ Secondary | Complex analytics queries — generates type-safe Go code from SQL |
| `pgx` (raw driver) | Use via GORM | GORM uses pgx under the hood |
| Prisma for Go | ❌ Doesn't exist | Prisma is Node.js only |

**Decision: GORM as primary ORM + golang-migrate for schema migrations.**

### 3. PostgreSQL or MongoDB?
**PostgreSQL — 100%, do not switch.**

Your data is **highly relational**: Users → Exams → Sections → Questions → Attempts → Responses.  
MongoDB is for unstructured/document-centric data. Exam platforms need:
- Foreign key constraints (data integrity)
- JOINs across tables
- Transactions (critical for attempt grading)
- Aggregations for analytics

PostgreSQL does all of this perfectly.

---

## 📁 Backend Folder Structure

```
backend/
├── cmd/
│   └── server/
│       └── main.go          ← Entry point: wires up everything
├── internal/
│   ├── auth/
│   │   ├── handler.go       ← HTTP handlers (login, register, refresh, logout)
│   │   ├── service.go       ← Business logic (verify password, issue JWT)
│   │   ├── repo.go          ← DB queries (find user by email, store refresh token)
│   │   └── middleware.go    ← JWT auth middleware for protected routes
│   ├── user/
│   │   ├── handler.go
│   │   ├── service.go
│   │   ├── repo.go
│   │   └── model.go         ← GORM model struct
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
│   │   ├── handler.go       ← Start attempt, submit response, final submit
│   │   ├── service.go       ← Grading logic, score calculation
│   │   └── repo.go
│   ├── proctoring/
│   │   ├── handler.go       ← Log anti-cheat events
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
│   │   ├── handler.go       ← Dashboard stats, leaderboard, report exports
│   │   └── service.go
│   └── execution/
│       ├── handler.go       ← Proxy code run requests to code-executor service
│       └── client.go        ← HTTP client to call code-executor :9090
├── pkg/
│   ├── config/
│   │   └── config.go        ← Viper: load .env / config.yaml
│   ├── database/
│   │   └── postgres.go      ← GORM connection setup, migrations
│   ├── redis/
│   │   └── redis.go         ← go-redis connection setup
│   ├── jwt/
│   │   └── jwt.go           ← Token generation and validation helpers
│   ├── logger/
│   │   └── zap.go           ← Zap structured logger setup
│   ├── validator/
│   │   └── validator.go     ← go-playground/validator setup
│   └── response/
│       └── response.go      ← Standard JSON response helpers {status, data, error}
├── db/
│   └── migrations/          ← golang-migrate SQL files (001_init.up.sql, etc.)
├── .env.example             ← Environment variable template
├── Dockerfile               ← Go binary Docker build
├── go.mod
└── go.sum
```

---

## 📡 Complete API Endpoints Plan

### 🔑 Auth (`/api/v1/auth`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | Admin | Register a user (student/staff) |
| `POST` | `/auth/login` | Public | Login → JWT access + refresh token |
| `POST` | `/auth/refresh` | Public | Get new access token with refresh token |
| `POST` | `/auth/logout` | Authenticated | Invalidate refresh token |
| `GET` | `/auth/me` | Authenticated | Get current user profile |

### 👥 Users (`/api/v1/users`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/users` | Admin/Staff | List users (paginated, filter by year/dept/role) |
| `GET` | `/users/:id` | Admin | Get user details + attempt history |
| `PUT` | `/users/:id` | Admin | Update user profile |
| `DELETE` | `/users/:id` | Admin | Delete user |
| `POST` | `/users/bulk` | Admin | Bulk import students (JSON array) |
| `GET` | `/users/leaderboard` | Authenticated | Points leaderboard |

### 📋 Exams (`/api/v1/exams`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/exams` | Student/Staff | List exams available to student |
| `POST` | `/exams` | Staff/Admin | Create exam draft |
| `GET` | `/exams/:id` | Authenticated | Exam details with sections + question count |
| `PUT` | `/exams/:id` | Staff/Admin | Update exam config |
| `DELETE` | `/exams/:id` | Admin | Delete exam |
| `POST` | `/exams/:id/publish` | Staff/Admin | Publish exam |
| `POST` | `/exams/:id/close` | Staff/Admin | Close exam |
| `POST` | `/exams/:id/assign` | Staff/Admin | Assign exam to cohort (year/dept/section) |

### 🧩 Sections (`/api/v1/exams/:examId/sections`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/sections` | Authenticated | List sections for an exam |
| `POST` | `/sections` | Staff/Admin | Create section |
| `PUT` | `/sections/:id` | Staff/Admin | Update section (title, timer, lock policy) |
| `DELETE` | `/sections/:id` | Staff/Admin | Delete section |

### ❓ Questions (`/api/v1/exams/:examId/questions`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/questions` | Staff/Admin | List questions in exam |
| `POST` | `/questions` | Staff/Admin | Add question (MCQ, Coding, Essay) |
| `PUT` | `/questions/:id` | Staff/Admin | Edit question |
| `DELETE` | `/questions/:id` | Staff/Admin | Delete question |

### 🎯 Attempts (`/api/v1/attempts`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/attempts/start` | Student | Start exam attempt |
| `POST` | `/attempts/:id/response` | Student | Save/update answer for a question |
| `POST` | `/attempts/:id/submit` | Student | Final exam submission + trigger grading |
| `GET` | `/attempts/:id` | Student/Admin | View attempt state + results |
| `GET` | `/attempts/:id/review` | Student | Post-submission review of answers |

### 🛡️ Proctoring (`/api/v1/proctoring`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/proctoring/event` | Student | Log a violation event (face/tab/head) |
| `GET` | `/proctoring/:attemptId` | Admin/Staff | View full proctoring timeline for attempt |

### 💻 Code Execution Proxy (`/api/v1/execute`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/execute/run` | Student | Run code against sample test cases (proxied to code-executor) |

### 🏆 Points & Rewards (`/api/v1`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/points/history` | Student | My points history |
| `GET` | `/redeem/items` | Student | View rewards store catalog |
| `POST` | `/redeem/order` | Student | Redeem points for a reward |
| `GET` | `/redeem/orders` | Admin | View + manage all redemption orders |
| `PUT` | `/redeem/orders/:id` | Admin | Approve / reject order |

### 📊 Analytics (`/api/v1/analytics`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/analytics/dashboard` | Admin/Staff | Dashboard stats (active users, exams, submissions) |
| `GET` | `/analytics/exam/:id` | Admin/Staff | Per-exam analytics (score distribution, avg time) |
| `GET` | `/analytics/student/:id` | Admin/Staff | Per-student performance history |

### 🔔 Notifications (`/api/v1/notifications`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/notifications` | Authenticated | Get user notifications |
| `PUT` | `/notifications/:id/read` | Authenticated | Mark notification as read |

---

## ⚡ Key Go Libraries to Install

```bash
go get github.com/gin-gonic/gin              # Web framework
go get gorm.io/gorm                          # ORM
go get gorm.io/driver/postgres               # PostgreSQL driver
go get github.com/golang-migrate/migrate/v4  # DB migrations
go get github.com/go-redis/redis/v9          # Redis client
go get github.com/golang-jwt/jwt/v5          # JWT auth
go get golang.org/x/crypto/bcrypt           # Password hashing
go get github.com/go-playground/validator/v10 # Request validation
go get github.com/spf13/viper               # Config management
go get go.uber.org/zap                      # Structured logging
go get github.com/hibiken/asynq             # Redis-based job queue
go get github.com/google/uuid               # UUID generation
```

---

## 🚦 Development Build Order

1. `pkg/config`, `pkg/database`, `pkg/redis`, `pkg/logger` — Foundation
2. `internal/auth` — Login/register working end-to-end with JWT
3. `internal/user` — User CRUD with role-based access
4. `internal/exam` + `internal/section` + `internal/question` — Exam builder
5. `internal/attempt` — Student exam-taking flow + MCQ grading
6. `internal/proctoring` — Anti-cheat event logging
7. `internal/execution` — Proxy to code-executor service
8. `internal/points` + `internal/analytics` — Gamification + dashboards
