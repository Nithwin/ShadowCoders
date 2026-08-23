# 📘 Legacy Backend Specification & Architecture Reference (`backend-legacy`)

> **Purpose:** This document serves as the **master blueprint** for rewriting the backend in **Go (Golang)**. It documents every module, API route, database model, business logic rule, and background service present in the legacy Node.js Express system.

---

## 🗄️ 1. Database Architecture & Schema (Prisma PostgreSQL)

The legacy database consists of **22 models** and **17 enums**. Below is the complete relational specification.

### 👤 User & Authentication
- **`User`**: Core user entity (`STUDENT`, `STAFF`, `ADMIN`).
  - Fields: `id`, `email`, `password` (bcrypt hash), `name`, `role`, `department`, `reg_no` (registration number), `section`, `year`, `points` (gamification), `leetcodeId`, `leetcodeStats` (JSON).
  - Relations: Attempts, Assessments, Notifications, PointsHistory, RedeemOrders.
- **`RefreshToken`**: Stores JWT refresh tokens.
  - Fields: `id`, `userId`, `tokenHash`, `tokenId`, `expiresAt`.

### 📝 Exams & Assignment
- **`Exam`**: The central assessment entity.
  - Fields: `id`, `title`, `description`, `startAt`, `endAt`, `timingMode` (`OVERALL_ONLY`, `PER_SECTION_ONLY`, `BOTH`), `durationMins`, `sectionLockPolicy` (`NONE`, `LOCK_ON_COMPLETE`, `LINEAR_NO_BACKTRACK`), `status` (`DRAFT`, `PUBLISHED`, `CLOSED`), `maxAttempts`, `enableProctoring`, `mode` (`STANDARD`, `DYNAMIC`), `negativeMarkPerWrong`.
  - Relations: `ExamAssignment`, `ExamSection`, `Question`, `Attempt`.
- **`ExamAssignment`**: Cohort targeting for exams.
  - Fields: `id`, `examId`, `cohortYear`, `cohortDepartment`, `cohortSection`, `studentIds` (JSON array), `assignToAll` (Boolean).
- **`ExamSection`**: Sections inside an exam (e.g., Section A: Aptitude, Section B: Coding).
  - Fields: `id`, `examId`, `title`, `order`, `durationMins`, `startsAt`, `endsAt`.

### ❓ Questions & Pools
- **`Question`**: Individual questions.
  - Fields: `id`, `examId`, `type` (`MCQ`, `CODING`, `ESSAY`, `SPEAKING`, `LISTENING`, `FILL`, `READING`, `SQL`), `points`, `difficulty` (`EASY`, `MEDIUM`, `HARD`), `prompt`, `options` (JSON for MCQ), `correctOptionIds` (JSON), `starterCode`, `testcases` (JSON for Coding), `clozeTemplate`, `status` (`ACTIVE`, `INVALIDATED`).
- **`SectionQuestion`**: Link table linking questions to specific exam sections with `order`.
- **`QuestionPool`**: Pre-generated bank of questions for AI/Dynamic exams grouped by `topic` and `difficulty`.

### ⏱️ Attempts, Proctoring & Responses
- **`Attempt`**: A student's exam sitting instance.
  - Fields: `id`, `examId`, `studentId`, `attemptNo`, `startedAt`, `submittedAt`, `status` (`IN_PROGRESS`, `SUBMITTED`), `score`, `maxScore`, `timeSpentSec`, `submissionType` (`NORMAL`, `AUTO`), `eyeTrackingViolations`, `headTrackingViolations`.
- **`AttemptSection`**: Tracking per-section timer & state during an attempt.
- **`ProctoringEvent`**: Logs anti-cheat violations during an attempt.
  - Fields: `id`, `attemptId`, `eventType` (`EYE_TRACKING_VIOLATION`, `HEAD_TRACKING_VIOLATION`, `FACE_NOT_DETECTED`, `MULTIPLE_FACES_DETECTED`, `LOOKING_AWAY`, `HEAD_TURNED_AWAY`), `severity`, `timestamp`, `metadata`.
- **`Response`**: Student answer for a single question.
  - Fields: `id`, `attemptId`, `questionId`, `type`, `chosenOptionIds` (MCQ), `code` & `language` (Coding), `textAnswer` (Essay), `earnedPoints`, `verdict` (`ACCEPTED`, `WRONG_ANSWER`, `TIME_LIMIT_EXCEEDED`, etc.), `feedback`.

### 🏆 Gamification & Store
- **`RedeemItem`**: Rewards catalog item (e.g., OD leave passes, goodies).
- **`RedeemOrder`**: Student reward redemption request with admin approval workflow.
- **`PointsHistory`**: Audit log of points earned/spent.

---

## 📡 2. Complete API Endpoint Catalog

### 🔑 Auth Module (`/api/auth`)
| Method | Path | Auth Required | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Admin | Register new student/staff |
| `POST` | `/api/auth/login` | Public | Login with email/reg_no + password -> returns Access Token (JWT) & Refresh Token |
| `POST` | `/api/auth/refresh` | Public | Refresh expired access token |
| `POST` | `/api/auth/logout` | Authenticated | Invalidate refresh token |
| `GET` | `/api/auth/me` | Authenticated | Get current logged-in user profile |

### 👥 User Management (`/api/users`)
| Method | Path | Auth Required | Description |
|---|---|---|---|
| `GET` | `/api/users` | Admin / Staff | List users with pagination, filter by year/dept/role |
| `GET` | `/api/users/:id` | Admin | Get user profile details & exam history |
| `PUT` | `/api/users/:id` | Admin | Update user details / reset password |
| `DELETE` | `/api/users/:id` | Admin | Delete user |
| `POST` | `/api/users/bulk-upload` | Admin | Bulk import students via JSON/CSV |

### 📋 Exam Management (`/api/exams`)
| Method | Path | Auth Required | Description |
|---|---|---|---|
| `GET` | `/api/exams` | Student / Staff | List available exams for student cohort or all exams for admin |
| `POST` | `/api/exams` | Admin / Staff | Create new exam draft |
| `GET` | `/api/exams/:id` | Authenticated | Get exam details (with sections & questions) |
| `PUT` | `/api/exams/:id` | Admin / Staff | Update exam configuration |
| `DELETE` | `/api/exams/:id` | Admin | Delete exam |
| `POST` | `/api/exams/:id/publish` | Admin / Staff | Change exam status from `DRAFT` to `PUBLISHED` |

### 🧩 Sections & Questions (`/api/sections` & `/api/questions`)
| Method | Path | Auth Required | Description |
|---|---|---|---|
| `POST` | `/api/sections` | Admin / Staff | Create section inside exam |
| `POST` | `/api/questions` | Admin / Staff | Add question to exam/section |
| `PUT` | `/api/questions/:id` | Admin / Staff | Edit question prompt/options/testcases |
| `DELETE` | `/api/questions/:id` | Admin / Staff | Remove question |

### 🎯 Exam Execution & Attempts (`/api/attempts`)
| Method | Path | Auth Required | Description |
|---|---|---|---|
| `POST` | `/api/attempts/start` | Student | Start an attempt for an exam (creates `Attempt` record) |
| `POST` | `/api/attempts/:id/response` | Student | Submit/save answer for a question in real-time |
| `POST` | `/api/attempts/:id/submit` | Student | Final submit of exam attempt -> triggers auto-grading |
| `GET` | `/api/attempts/:id` | Student / Admin | Get attempt state, responses & results |

### 🛡️ Proctoring Module (`/api/proctoring`)
| Method | Path | Auth Required | Description |
|---|---|---|---|
| `POST` | `/api/proctoring/log` | Student | Log anti-cheat violation (face missing, tab switch, head turned) |
| `GET` | `/api/attempts/:id/proctoring` | Admin / Staff | View proctoring timeline and violation logs for an attempt |

### 💻 Code Execution (`/api/execution`)
| Method | Path | Auth Required | Description |
|---|---|---|---|
| `POST` | `/api/execution/run` | Student | Execute code against sample test cases (Sandboxed execution) |

### 🎁 Points & Rewards (`/api/points` & `/api/redeem`)
| Method | Path | Auth Required | Description |
|---|---|---|---|
| `GET` | `/api/redeem/items` | Student | View store catalog |
| `POST` | `/api/redeem/order` | Student | Purchase item with earned points |
| `GET` | `/api/redeem/orders` | Admin | Manage & approve/reject student redemption requests |

---

## ⚡ 3. Critical Business & Technical Logic

1. **Auto-Grading Pipeline (`grading.service.ts`)**:
   - MCQ & Fill-in-blanks: Evaluated synchronously upon submission against `correctOptionIds`.
   - Coding: Evaluated by running code against hidden test cases. Earns points proportional to passed test cases.
   - Negative marking: Deducts points if `negativeMarkPerWrong` is enabled on the exam.

2. **Proctoring Warning & Auto-Submission (`useFullscreenManagement` & `cron/auto-submit.ts`)**:
   - Browser tracks MediaPipe face landmark direction and tab visibility.
   - Violations send a payload to `POST /api/proctoring/log`.
   - If total violations exceed `maxTabSwitches`, the exam auto-submits.

3. **Multi-Section Lock Policy (`sectionLockPolicy`)**:
   - `NONE`: Free navigation between sections.
   - `LOCK_ON_COMPLETE`: Once student submits section, it locks permanently.
   - `LINEAR_NO_BACKTRACK`: Sections must be completed sequentially; student cannot return to past sections.

---

## 🚀 4. Blueprint for the Go Backend Rewrite

When rewriting this system in **Go (Golang)**:

1. **Database Layer**: Use **GORM** or **Ent** (or raw `pgx` with `sqlc` for maximum performance) connecting to PostgreSQL.
2. **Web Framework**: Use **Gin**, **Fiber**, or **Chi** for lightning-fast routing.
3. **Multi-Tenancy**: Add `tenant_id UUID` to all tables and enforce **PostgreSQL Row-Level Security (RLS)**.
4. **Code Execution Engine**: Build a lightweight Go worker using the Docker API (`client.ContainerCreate` / `client.ContainerStart`) with cgroup resource limits (CPU: 0.5 cores, RAM: 128MB, execution timeout: 3 seconds).
