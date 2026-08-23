# 07 — Go Backend Step-by-Step Build Order Guide

> **Goal:** Build the Go backend module by module in logical order. Test each piece before moving to the next.

---

## 🚦 Recommended Step-by-Step Order

```
[Phase 1: Foundation] ──► [Phase 2: Auth] ──► [Phase 3: Users] ──► [Phase 4: Exams] ──► [Phase 5: Attempts]
```

---

### 🧱 Phase 1: Foundation & Shared Helpers (Day 1)
Build the foundational utilities that all other modules will depend on.

1. **`.env` and `pkg/config`**
   - Create `.env` file with `PORT`, `DB_URL`, `JWT_SECRET`, `REDIS_URL`.
   - Load environment variables into a Go struct.
2. **`pkg/response`**
   - Create helper functions to send standard JSON responses and error responses via `net/http`:
     - `response.JSON(w, http.StatusOK, data)`
     - `response.Error(w, http.StatusBadRequest, "invalid payload")`
3. **`pkg/database`**
   - Connect to PostgreSQL using GORM (`gorm.Open(postgres.Open(dsn), &gorm.Config{})`).
   - Run `db.AutoMigrate(...)` for initial model structs.
4. **`cmd/server/main.go` (or `backend/main.go`)**
   - Start an `http.Server` with `http.NewServeMux()`.
   - Test a simple `/health` endpoint to verify DB connection and server startup.

---

### 🔑 Phase 2: Authentication & Middleware (Day 2)
Get user registration, password hashing, and JWT tokens working.

1. **`pkg/jwt`**
   - Implement `GenerateToken(userID, role)` and `ValidateToken(tokenStr)`.
2. **`internal/auth/model.go`**
   - Define `User` and `RefreshToken` GORM structs.
3. **`internal/auth/repo.go`**
   - Write DB queries: `CreateUser`, `FindByEmail`, `StoreRefreshToken`.
4. **`internal/auth/service.go`**
   - Business logic: Hash password with `bcrypt`, verify credentials, generate JWT.
5. **`internal/auth/handler.go`**
   - HTTP Handlers for `POST /api/v1/auth/register` and `POST /api/v1/auth/login`.
6. **`pkg/middleware/auth.go`**
   - HTTP Middleware that extracts `Authorization: Bearer <token>`, validates it, and injects user ID/role into `r.Context()`.

---

### 👥 Phase 3: User Management (Day 3)
Build role-based user endpoints.

1. **`internal/user`**
   - `GET /api/v1/users/me` — Get current user profile.
   - `GET /api/v1/users` — List users (Admin/Staff only).
   - `PUT /api/v1/users/{id}` — Update user roles/dept/year.

---

### 📋 Phase 4: Exam & Question Management (Day 4 - Day 5)
Build the exam authoring system.

1. **`internal/exam`**
   - Models: `Exam`, `ExamSection`, `Question`, `SectionQuestion`.
   - `POST /api/v1/exams` — Create exam draft.
   - `GET /api/v1/exams` — List exams.
   - `POST /api/v1/exams/{id}/publish` — Publish exam.
2. **`internal/section` & `internal/question`**
   - CRUD endpoints for adding sections and questions (MCQ, Coding, Essay) to an exam.

---

### 🎯 Phase 5: Student Attempts & Auto-Grading (Day 6 - Day 7)
Build student test-taking and grading logic.

1. **`internal/attempt`**
   - Models: `Attempt`, `Response`.
   - `POST /api/v1/attempts/start` — Start attempt.
   - `POST /api/v1/attempts/{id}/response` — Save real-time answers.
   - `POST /api/v1/attempts/{id}/submit` — Final submit + trigger MCQ auto-grading in GORM transaction.

---

### 🛡️ Phase 6: Proctoring & Code Execution (Day 8+)
Add security and execution proxies.

1. **`internal/proctoring`**
   - `POST /api/v1/proctoring/event` — Log anti-cheat tab switches/face detection events.
2. **`internal/execution`**
   - Proxy endpoint to call `code-executor` service for sandboxed code execution.

---

## 💡 Review Checklist for Each Phase

Before asking for review on a completed module:
- [ ] Does `go build ./...` compile without errors?
- [ ] Are errors checked explicitly (`if err != nil`)?
- [ ] Are database operations wrapped properly?
- [ ] Does HTTP handler return proper JSON status codes?
