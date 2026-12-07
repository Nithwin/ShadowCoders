# Backend V1 Implementation Roadmap & TODO

This document tracks all API endpoints required to build a stable, production-ready **V1 Exam Portal**.

---

## 🧭 High-Level Implementation Phases

```
[Phase 1: Auth & Profile] ➔ [Phase 2: User Management] ➔ [Phase 3: Exams] ➔ [Phase 4: Questions] ➔ [Phase 5: Attempts] ➔ [Phase 6: Results]
```

---

## 📋 Endpoint Checklist

### Phase 1: Authentication & Identity
- [x] `GET /healthz` — Service health check
- [x] `POST /api/v1/auth/register` — Student self-registration (Student role only)
- [x] `POST /api/v1/auth/login` — Universal login (Student, Staff, Admin)
- [x] `POST /api/v1/auth/refresh` — Refresh expired JWT access token
- [x] `OPTIONS /api/v1/*` — Global CORS preflight handler
- [ ] `GET /api/v1/auth/me` — Return current authenticated user profile & role

---

### Phase 2: Role-Based User Management (`/api/v1/users`)
- [ ] `POST /api/v1/users` — Staff creates Students; Admin creates Students/Staff
- [ ] `GET /api/v1/users` — List users with pagination and role filters (`?role=Student`)
- [ ] `GET /api/v1/users/:id` — View specific user details (Staff / Admin)
- [ ] `DELETE /api/v1/users/:id` — Deactivate or delete user account (Admin only)

---

### Phase 3: Exam Creation & Management (`/api/v1/exams`)
- [ ] `POST /api/v1/exams` — Create a draft exam (Staff / Admin)
- [ ] `GET /api/v1/exams` — List exams (Students see Published; Staff see all owned)
- [ ] `GET /api/v1/exams/:id` — View exam details and instructions
- [ ] `PUT /api/v1/exams/:id` — Update exam metadata & settings (Staff / Admin)
- [ ] `POST /api/v1/exams/:id/publish` — Publish exam so students can view & take it (Staff / Admin)
- [ ] `DELETE /api/v1/exams/:id` — Delete draft exam (Staff / Admin)

---

### Phase 4: Question Bank & Options (`/api/v1/exams/:id/questions`)
- [ ] `POST /api/v1/exams/:id/questions` — Add MCQ or Short Answer question with options
- [ ] `GET /api/v1/exams/:id/questions` — Staff views all questions + correct answers
- [ ] `PUT /api/v1/questions/:id` — Update question text, options, or marks
- [ ] `DELETE /api/v1/questions/:id` — Remove question from exam

---

### Phase 5: Student Exam Execution & Attempts (`/api/v1/attempts`)
- [ ] `POST /api/v1/exams/:id/start` — Student starts attempt (generates timer, hides correct answers)
- [ ] `POST /api/v1/attempts/:id/answer` — Autosave/update student's answer per question
- [ ] `POST /api/v1/attempts/:id/submit` — Final submission & auto-calculate MCQ score

---

### Phase 6: Results & Analytics (`/api/v1/results`)
- [ ] `GET /api/v1/attempts/:id/result` — Student views own score, correct options, & breakdown
- [ ] `GET /api/v1/exams/:id/results` — Staff leaderboard of all student scores & pass/fail status

---

## 📡 Detailed Endpoint Specifications (In Order)

---

### 1. `GET /api/v1/auth/me`
* **Role:** Any logged-in user (`Student`, `Staff`, `Admin`)
* **Headers:** `Authorization: Bearer <access_token>`
* **Sample Response (`200 OK`):**
  ```json
  {
    "id": 1,
    "email": "student@college.edu",
    "name": "John Doe",
    "role": "Student",
    "reg_no": "24CS001",
    "year": 2024
  }
  ```

---

### 2. `POST /api/v1/users`
* **Role:** `Staff` (can only create `Student`) or `Admin` (can create `Student`, `Staff`, `Admin`)
* **Headers:** `Authorization: Bearer <access_token>`
* **Sample Request:**
  ```json
  {
    "email": "alice@college.edu",
    "name": "Alice Smith",
    "password": "InitialPassword123",
    "role": "Student",
    "reg_no": "24CS002",
    "year": 2024
  }
  ```
* **Sample Response (`201 Created`):**
  ```json
  {
    "message": "User created successfully",
    "user": {
      "id": 2,
      "email": "alice@college.edu",
      "name": "Alice Smith",
      "role": "Student"
    }
  }
  ```

---

### 3. `GET /api/v1/users`
* **Role:** `Staff` or `Admin`
* **Query Params:** `?role=Student&page=1&limit=20`
* **Sample Response (`200 OK`):**
  ```json
  {
    "users": [
      { "id": 1, "name": "John Doe", "email": "student@college.edu", "role": "Student", "reg_no": "24CS001" },
      { "id": 2, "name": "Alice Smith", "email": "alice@college.edu", "role": "Student", "reg_no": "24CS002" }
    ],
    "total": 2
  }
  ```

---

### 4. `POST /api/v1/exams`
* **Role:** `Staff` or `Admin`
* **Sample Request:**
  ```json
  {
    "title": "Data Structures Midterm 2026",
    "description": "Covers Stacks, Queues, Binary Trees, and Sorting.",
    "duration_mins": 60,
    "start_at": "2026-09-15T10:00:00Z",
    "end_at": "2026-09-15T18:00:00Z",
    "total_marks": 50,
    "pass_marks": 20
  }
  ```
* **Sample Response (`201 Created`):**
  ```json
  {
    "message": "Exam created successfully",
    "exam": {
      "id": 1,
      "title": "Data Structures Midterm 2026",
      "status": "DRAFT",
      "duration_mins": 60,
      "total_marks": 50
    }
  }
  ```

---

### 5. `GET /api/v1/exams`
* **Role:** Any logged-in user
* **Behavior:** Students receive only `PUBLISHED` exams; Staff receive all their exams.
* **Sample Response (`200 OK`):**
  ```json
  {
    "exams": [
      {
        "id": 1,
        "title": "Data Structures Midterm 2026",
        "status": "PUBLISHED",
        "duration_mins": 60,
        "start_at": "2026-09-15T10:00:00Z",
        "end_at": "2026-09-15T18:00:00Z"
      }
    ]
  }
  ```

---

### 6. `POST /api/v1/exams/:id/questions`
* **Role:** `Staff` or `Admin`
* **Sample Request:**
  ```json
  {
    "question_text": "What is the average time complexity of Quicksort?",
    "type": "MCQ",
    "marks": 2,
    "options": [
      { "option_text": "O(n log n)", "is_correct": true },
      { "option_text": "O(n^2)", "is_correct": false },
      { "option_text": "O(n)", "is_correct": false }
    ],
    "explanation": "Average case partitioning produces O(n log n)."
  }
  ```
* **Sample Response (`201 Created`):**
  ```json
  {
    "message": "Question added successfully",
    "question_id": 101
  }
  ```

---

### 7. `POST /api/v1/exams/:id/publish`
* **Role:** `Staff` or `Admin`
* **Sample Response (`200 OK`):**
  ```json
  {
    "message": "Exam published successfully",
    "status": "PUBLISHED"
  }
  ```

---

### 8. `POST /api/v1/exams/:id/start`
* **Role:** `Student`
* **Behavior:** Creates attempt with start time. Returns questions **without** `is_correct` flags.
* **Sample Response (`201 Created`):**
  ```json
  {
    "attempt_id": 42,
    "exam_id": 1,
    "duration_mins": 60,
    "ends_at": "2026-09-15T11:00:00Z",
    "questions": [
      {
        "id": 101,
        "question_text": "What is the average time complexity of Quicksort?",
        "marks": 2,
        "options": [
          { "id": 1, "option_text": "O(n log n)" },
          { "id": 2, "option_text": "O(n^2)" },
          { "id": 3, "option_text": "O(n)" }
        ]
      }
    ]
  }
  ```

---

### 9. `POST /api/v1/attempts/:id/answer`
* **Role:** `Student` (autosaves answer)
* **Sample Request:**
  ```json
  {
    "question_id": 101,
    "selected_option_id": 1
  }
  ```
* **Sample Response (`200 OK`):**
  ```json
  { "status": "saved" }
  ```

---

### 10. `POST /api/v1/attempts/:id/submit`
* **Role:** `Student`
* **Behavior:** Locks attempt, auto-scores MCQs against database correct answers.
* **Sample Response (`200 OK`):**
  ```json
  {
    "message": "Exam submitted successfully",
    "attempt_id": 42,
    "score": 46,
    "total_marks": 50,
    "passed": true
  }
  ```

---

### 11. `GET /api/v1/exams/:id/results`
* **Role:** `Staff` or `Admin`
* **Sample Response (`200 OK`):**
  ```json
  {
    "exam_id": 1,
    "title": "Data Structures Midterm 2026",
    "total_attempts": 32,
    "average_score": 39.2,
    "results": [
      { "student_name": "John Doe", "reg_no": "24CS001", "score": 46, "status": "PASSED" },
      { "student_name": "Alice Smith", "reg_no": "24CS002", "score": 48, "status": "PASSED" }
    ]
  }
  ```
