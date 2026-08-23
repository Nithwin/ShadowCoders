# 05 — API Specification & Go Architecture Guide

> **Purpose:** Reference guide for request/response JSON formats, endpoint paths, Go layer architecture, and naming conventions.

---

## 🏛️ 1. Go Architecture: Where Does Each Code Live?

In a Go backend with clean architecture, code is divided into **3 primary layers** plus **Handlers**:

```
Client (HTTP Request)
      │
      ▼
[ 1. Handler ]   → Reads HTTP Request (JSON body, headers, URL params)
      │            Calls Service
      │            Writes HTTP Response (JSON status, headers)
      ▼
[ 2. Service ]   → Business logic (validation, password hashing, calculations)
      │            Calls Repository
      ▼
[ 3. Repository] → Database queries (GORM calls, SQL queries)
      │
      ▼
[ PostgreSQL ]
```

### File Responsibilities in Each Package (e.g., `internal/auth`):

| File | Responsibilities | Naming Conventions |
|---|---|---|
| `model.go` | Data structs (GORM DB tables, Request DTOs, Response DTOs) | `User`, `LoginRequest`, `LoginResponse` |
| `repo.go` | DB queries ONLY (no HTTP, no business rules) | `CreateUser()`, `FindByEmail()`, `GetByID()` |
| `service.go` | Business rules (hashing, JWT generation, checks) | `Register()`, `Login()`, `RefreshToken()` |
| `handler.go` | HTTP routes (reading `r.Body`, writing `w.Write`) | `HandleRegister()`, `HandleLogin()` |

---

## 📐 2. Function Naming Conventions in Go

1. **Exported functions (Public across packages):** Must start with a **Capital Letter** (e.g., `HandleLogin`, `CreateUser`, `ValidateToken`).
2. **Unexported functions (Private to package):** Start with **lowercase** (e.g., `parseClaims`, `hashPassword`).
3. **HTTP Handlers:** Prefix with `Handle...` or suffix with `...Handler` (e.g., `HandleLogin`, `HandleCreateExam`).
4. **Service methods:** Action verbs (e.g., `Login`, `RegisterUser`, `SubmitAttempt`).
5. **Repository methods:** Database operations (e.g., `Create`, `FindByID`, `UpdateScore`).

---

## 📡 3. Standard JSON Response Format

All API endpoints should return a uniform JSON response format using `pkg/response`:

### Success Response (`200 OK`, `201 Created`)
```json
{
  "success": true,
  "data": { ... }
}
```

### Error Response (`400 Bad Request`, `401 Unauthorized`, `500 Internal Server Error`)
```json
{
  "success": false,
  "error": "Invalid email or password"
}
```

---

## 📋 4. Detailed Endpoints Specification & Formats

---

### 🔑 Authentication Module (`/api/v1/auth`)

#### 1. User Registration
- **Route:** `POST /api/v1/auth/register`
- **Auth:** Admin only
- **Request Body:**
  ```json
  {
    "email": "student@college.edu",
    "password": "Password@123",
    "name": "Alex Johnson",
    "role": "STUDENT",
    "regNo": "713521104001",
    "department": "CSE",
    "year": 3,
    "section": "A"
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "c7b3d9e2-8f1a-4e5c-9d3b-2a1f0e4c6b8a",
      "email": "student@college.edu",
      "name": "Alex Johnson",
      "role": "STUDENT",
      "regNo": "713521104001"
    }
  }
  ```

#### 2. User Login
- **Route:** `POST /api/v1/auth/login`
- **Auth:** Public
- **Request Body:**
  ```json
  {
    "email": "student@college.edu",
    "password": "Password@123"
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "accessToken": "eyJhbGciOiJIUzI1Ni...",
      "refreshToken": "d8e9f0a1-2b3c...",
      "user": {
        "id": "c7b3d9e2-8f1a-4e5c-9d3b-2a1f0e4c6b8a",
        "email": "student@college.edu",
        "name": "Alex Johnson",
        "role": "STUDENT"
      }
    }
  }
  ```

#### 3. Refresh Access Token
- **Route:** `POST /api/v1/auth/refresh`
- **Auth:** Public
- **Request Body:**
  ```json
  {
    "refreshToken": "d8e9f0a1-2b3c..."
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "accessToken": "eyJhbGciOiJIUzI1Ni..."
    }
  }
  ```

#### 4. Get Current Profile
- **Route:** `GET /api/v1/auth/me`
- **Auth:** Authenticated (`Authorization: Bearer <token>`)
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "c7b3d9e2-8f1a-4e5c-9d3b-2a1f0e4c6b8a",
      "email": "student@college.edu",
      "name": "Alex Johnson",
      "role": "STUDENT",
      "points": 150,
      "regNo": "713521104001",
      "department": "CSE",
      "year": 3
    }
  }
  ```

---

### 📋 Exam Management Module (`/api/v1/exams`)

#### 1. Create Exam Draft
- **Route:** `POST /api/v1/exams`
- **Auth:** Staff / Admin
- **Request Body:**
  ```json
  {
    "title": "Data Structures Placement Test 1",
    "description": "Assessment covering Arrays, Trees, and Dynamic Programming.",
    "durationMins": 90,
    "startAt": "2026-09-01T09:00:00Z",
    "endAt": "2026-09-01T12:00:00Z",
    "timingMode": "OVERALL_ONLY",
    "sectionLockPolicy": "NONE",
    "enableProctoring": true,
    "maxTabSwitches": 3
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "e1f2a3b4-5c6d-7e8f-9a0b-1c2d3e4f5a6b",
      "title": "Data Structures Placement Test 1",
      "status": "DRAFT",
      "durationMins": 90
    }
  }
  ```

#### 2. List Available Exams
- **Route:** `GET /api/v1/exams`
- **Auth:** Student / Staff
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "e1f2a3b4-5c6d-7e8f-9a0b-1c2d3e4f5a6b",
        "title": "Data Structures Placement Test 1",
        "status": "PUBLISHED",
        "durationMins": 90,
        "startAt": "2026-09-01T09:00:00Z",
        "endAt": "2026-09-01T12:00:00Z",
        "enableProctoring": true
      }
    ]
  }
  ```

---

### 🎯 Attempt Execution Module (`/api/v1/attempts`)

#### 1. Start Exam Attempt
- **Route:** `POST /api/v1/attempts/start`
- **Auth:** Student
- **Request Body:**
  ```json
  {
    "examId": "e1f2a3b4-5c6d-7e8f-9a0b-1c2d3e4f5a6b"
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "attemptId": "a9b8c7d6-e5f4-3a2b-1c0d-9e8f7a6b5c4d",
      "examId": "e1f2a3b4-5c6d-7e8f-9a0b-1c2d3e4f5a6b",
      "startedAt": "2026-09-01T09:05:00Z",
      "status": "IN_PROGRESS"
    }
  }
  ```

#### 2. Save Answer Response (Real-time auto-save)
- **Route:** `POST /api/v1/attempts/{id}/response`
- **Auth:** Student
- **Request Body:**
  ```json
  {
    "questionId": "q101",
    "type": "CODING",
    "code": "def solution(arr):\n    return sorted(arr)",
    "language": "python"
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "saved": true,
      "updatedAt": "2026-09-01T09:20:15Z"
    }
  }
  ```

#### 3. Final Submit Exam
- **Route:** `POST /api/v1/attempts/{id}/submit`
- **Auth:** Student
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "attemptId": "a9b8c7d6-e5f4-3a2b-1c0d-9e8f7a6b5c4d",
      "status": "SUBMITTED",
      "score": 85.5,
      "maxScore": 100,
      "submittedAt": "2026-09-01T10:15:00Z"
    }
  }
  ```

---

### 🛡️ Proctoring Module (`/api/v1/proctoring`)

#### Log Violation Event
- **Route:** `POST /api/v1/proctoring/event`
- **Auth:** Student
- **Request Body:**
  ```json
  {
    "attemptId": "a9b8c7d6-e5f4-3a2b-1c0d-9e8f7a6b5c4d",
    "eventType": "TAB_SWITCH",
    "description": "User switched browser tab",
    "severity": "warning"
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "totalViolations": 2,
      "maxAllowed": 3,
      "autoSubmitted": false
    }
  }
  ```
