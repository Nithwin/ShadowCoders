# API Specification

> Base URL: `/api/v1`
> Compatibility mount: `/api` (same handlers)
> Content type: `application/json`
> Authentication: `Authorization: Bearer <access_token>`

## Conventions

### Success responses

Responses return JSON objects, arrays, or paginated envelopes:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "totalCount": 0,
    "totalPages": 1
  }
}
```

### Error responses

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Descriptive message"
  }
}
```

Common codes:

| Code | HTTP status |
| ---- | ----------- |
| `VALIDATION_ERROR` | 400 |
| `UNAUTHORIZED` | 401 |
| `FORBIDDEN` | 403 |
| `RESOURCE_NOT_FOUND` | 404 |
| `DUPLICATE_RESOURCE` | 409 |
| `TOO_MANY_REQUESTS` | 429 |
| `INTERNAL_ERROR` | 500 |

### Authentication flow

1. `POST /auth/login` returns an access token and sets a `refreshToken` cookie.
2. Send the access token in the `Authorization` header.
3. On expiry, call `POST /auth/refresh` with the cookie to receive a new access
   token.
4. `POST /auth/logout` deletes the stored refresh token and clears the cookie.

## Authentication

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| POST | `/auth/register` | Public | Create a student account |
| POST | `/auth/login` | Public | Authenticate and receive an access token |
| POST | `/auth/refresh` | Cookie | Issue a new access token |
| POST | `/auth/logout` | Public | Invalidate the refresh token |
| GET | `/auth/me` | Authenticated | Current user profile |
| PATCH | `/auth/me` | Authenticated | Update name, year, department, section, picture URL, LeetCode ID, GitHub URL |
| POST | `/auth/change-password` | Authenticated | Change password |
| POST | `/auth/me/picture` | Authenticated | Upload profile picture as multipart field `picture` |

Login request:

```json
{
  "email": "student@example.com",
  "password": "secret"
}
```

Login response:

```json
{
  "accessToken": "<jwt>"
}
```

## Users

All routes require staff or admin access.

| Method | Path | Description |
| ------ | ---- | ----------- |
| GET | `/users` | List users with `role`, `department`, `year`, `sortBy`, `sortOrder` |
| POST | `/users` | Create a user |
| GET | `/users/{id}` | Get a user |
| PUT | `/users/{id}` | Update a user |
| DELETE | `/users/{id}` | Delete a user and dependent records |
| GET | `/users/{id}/picture` | Public profile image |

## Settings and Notifications

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| GET | `/settings` | Authenticated | Read user settings |
| PUT | `/settings` | Authenticated | Merge user settings |
| GET | `/notifications` | Authenticated | List notifications |
| PUT | `/notifications/{id}/read` | Authenticated | Mark one as read |
| PUT | `/notifications/read-all` | Authenticated | Mark all as read |

## Student Exams and Attempts

| Method | Path | Description |
| ------ | ---- | ----------- |
| GET | `/student/exams` | List assigned exams; filters `page`, `pageSize`, `filter`, `q` |
| GET | `/student/exams/{examId}` | Assigned exam details |
| POST | `/student/exams/{examId}/start` | Start or resume an attempt |
| GET | `/student/exams/{examId}/leaderboard` | Exam leaderboard; optional `limit` |
| GET | `/student/attempts` | Latest submitted attempt per exam |
| GET | `/student/attempts/{attemptId}` | Attempt state and responses |
| GET | `/student/attempts/{attemptId}/question/{questionId}` | Scrubbed question |
| GET | `/student/attempts/{attemptId}/results` | Results with rank when released |
| POST | `/student/attempts/{attemptId}/responses` | Save an answer |
| POST | `/student/attempts/{attemptId}/submit` | Submit and grade |
| POST | `/student/attempts/{attemptId}/run-code` | Execute code against test cases |

Save response request:

```json
{
  "questionId": "uuid",
  "answer": {
    "chosenOptionIds": ["b"]
  }
}
```

Coding answer:

```json
{
  "questionId": "uuid",
  "answer": {
    "code": "print(1)",
    "language": "python"
  }
}
```

Submit request:

```json
{
  "submissionReason": ""
}
```

## Admin Exams

| Method | Path | Description |
| ------ | ---- | ----------- |
| POST | `/admin/exams` | Create an exam and default sections |
| GET | `/admin/exams` | List exams with pagination, status, and search |
| GET | `/admin/exams/{examId}` | Full exam detail |
| PUT | `/admin/exams/{examId}` | Update exam |
| DELETE | `/admin/exams/{examId}` | Delete exam and related records |
| POST | `/admin/exams/{examId}/assign` | Assign to all, cohort, student IDs, or registration numbers |
| DELETE | `/admin/exams/{examId}/assignments/{assignmentId}` | Remove an assignment |
| POST | `/admin/exams/{examId}/publish` | Publish a draft with at least one assignment |
| POST | `/admin/exams/{examId}/generate` | Trigger dynamic question generation |
| PATCH | `/admin/exams/{examId}/release-results` | Toggle result visibility |
| GET | `/admin/exams/{examId}/export` | Download results as XLSX |

Create exam request:

```json
{
  "title": "Midterm",
  "description": "Optional",
  "startAt": "2026-12-07T09:00:00.000Z",
  "endAt": "2026-12-07T11:00:00.000Z",
  "durationMins": 120,
  "timingMode": "OVERALL_ONLY",
  "sectionLockPolicy": "NONE",
  "randomizeQuestions": false,
  "maxAttempts": 1,
  "allowedLanguages": ["python", "javascript"],
  "enableProctoring": true,
  "releaseResults": true
}
```

## Admin Questions and Sections

| Method | Path | Description |
| ------ | ---- | ----------- |
| GET | `/admin/exams/{examId}/questions` | List exam questions |
| POST | `/admin/exams/{examId}/questions` | Add questions in bulk |
| PUT | `/admin/questions/{questionId}` | Update a question |
| DELETE | `/admin/questions/{questionId}` | Delete when unanswered |
| GET | `/admin/exams/{examId}/sections` | List sections with questions |
| POST | `/admin/exams/{examId}/sections` | Create a section |
| POST | `/admin/sections/{sectionId}/questions` | Add questions to a section |
| PUT | `/admin/sections/{sectionId}` | Update a section |
| DELETE | `/admin/sections/{sectionId}` | Delete a section without attempts |
| DELETE | `/admin/sections/{sectionId}/questions/{questionId}` | Remove a question link |

Add questions request:

```json
{
  "questions": [
    {
      "type": "MCQ",
      "prompt": "2 + 2?",
      "order": 1,
      "points": 10,
      "options": [
        { "id": "a", "text": "3" },
        { "id": "b", "text": "4" }
      ],
      "correctOptionIds": ["b"]
    },
    {
      "type": "CODING",
      "prompt": "Sum two numbers",
      "order": 2,
      "points": 20,
      "starterCode": "",
      "testcases": [
        {
          "input": "1 2\n",
          "expectedOutput": "3\n",
          "isHidden": false,
          "timeoutMs": 2000
        }
      ]
    }
  ]
}
```

## Admin Attempts

| Method | Path | Description |
| ------ | ---- | ----------- |
| GET | `/admin/attempts/exam/{examId}` | Latest attempt per student with search |
| GET | `/admin/attempts/{attemptId}` | Full attempt for review |
| POST | `/admin/attempts/reset` | Delete attempts for an exam or students |
| POST | `/admin/attempts/resume` | Reopen submitted attempts |
| POST | `/admin/attempts/{attemptId}/force-submit` | Submit on behalf of a student |
| POST | `/admin/attempts/{attemptId}/re-evaluate` | Recompute grades; supports `dryRun` |
| POST | `/admin/attempts/{attemptId}/apply-reevaluation` | Persist supplied score updates |

## Grading and Evaluation

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| POST | `/grading/essay` | Staff | Grade an essay response |
| GET | `/queue/status` | Authenticated | Queue status stub |
| PUT | `/grading/response/{responseId}/override` | Staff | Override a response grade |
| POST | `/admin/responses/{responseId}/evaluate` | Staff | Create a manual evaluation |

Evaluation request:

```json
{
  "kind": "MANUAL",
  "score": 8,
  "comments": "Clear structure",
  "isFinal": true
}
```

## Execution

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| POST | `/execution/run` | Authenticated | Run arbitrary code |
| POST | `/student/attempts/{attemptId}/run-code` | Student | Run against question test cases |

Generic request:

```json
{
  "code": "print(1 + 1)",
  "language": "python",
  "input": ""
}
```

## Proctoring

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| POST | `/proctoring/events` | Authenticated | Record an event |
| GET | `/proctoring/events/{attemptId}` | Authenticated | List events |
| GET | `/proctoring/stats/{attemptId}` | Authenticated | Violation summary |
| GET | `/proctoring/recent/{attemptId}` | Authenticated | Recent events; optional `limit` |

Event request:

```json
{
  "attemptId": "uuid",
  "eventType": "EYE_TRACKING_VIOLATION",
  "severity": "high",
  "description": "Looked away",
  "metadata": { "durationMs": 2400 }
}
```

## Analytics

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| GET | `/admin/exams/{examId}/analytics` | Staff | Combined analytics |
| GET | `/admin/exams/{examId}/analytics/statistics` | Staff | Exam statistics |
| GET | `/admin/exams/{examId}/analytics/questions` | Staff | Question metrics |
| GET | `/admin/exams/{examId}/analytics/trends` | Staff | Performance trends |
| GET | `/admin/exams/{examId}/analytics/time` | Staff | Time analysis |
| GET | `/admin/analytics/leaderboard` | Staff | Global leaderboard |
| GET | `/admin/analytics/overview` | Staff | Dashboard overview |
| GET | `/student/analytics/insights` | Student | Personal insights |
| GET | `/student/activity` | Student | Yearly activity |
| GET | `/student/stats` | Student | Aggregate statistics |

## Points and Redemption

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| GET | `/student/points` | Student | Current balance |
| GET | `/student/points/history` | Student | Ledger with pagination and type filter |
| POST | `/admin/points/adjust` | Staff | Adjust a user balance |
| POST | `/admin/points/add-by-email` | Staff | Adjust by email |
| POST | `/admin/exams/{examId}/award-points` | Staff | Bulk award exam performance points |
| GET | `/student/redeem/items` | Student | Active catalog |
| POST | `/student/redeem/orders` | Student | Redeem an item |
| GET | `/student/redeem/orders` | Student | Own orders |
| GET | `/admin/redeem/items` | Staff | Full catalog |
| POST | `/admin/redeem/items` | Staff | Create an item |
| PUT | `/admin/redeem/items/{id}` | Staff | Update an item |
| GET | `/admin/redeem/orders` | Staff | All orders |
| GET | `/admin/redeem/orders/{id}` | Staff | Order detail |
| PUT | `/admin/redeem/orders/{id}` | Staff | Approve, reject, or complete |

Redeem order request:

```json
{
  "itemId": "uuid",
  "leaveDate": "2026-12-20T00:00:00.000Z",
  "message": "Optional note"
}
```

## Reports

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| POST | `/reports` | Student | Report a question |
| GET | `/reports` | Staff | List reports; filters `examId`, `status` |
| PATCH | `/reports/{reportId}/status` | Staff | Update report status |

## Rubrics

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| GET | `/admin/rubrics` | Staff | List with pagination and search |
| POST | `/admin/rubrics` | Staff | Create |
| GET | `/admin/rubrics/{rubricId}` | Staff | Detail with usage counts |
| PUT | `/admin/rubrics/{rubricId}` | Staff | Update |
| DELETE | `/admin/rubrics/{rubricId}` | Staff | Delete when unused |

## Templates

| Method | Path | Description |
| ------ | ---- | ----------- |
| POST | `/admin/exams/{examId}/template` | Create a template from an exam |
| POST | `/admin/templates/{templateId}/exam` | Create an exam from a template |
| GET | `/admin/templates` | List templates |
| GET | `/admin/templates/{templateId}` | Template detail |
| DELETE | `/admin/templates/{templateId}` | Delete an owned template |

## Assets

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| POST | `/admin/assets` | Staff | Upload file with `assetFile` and `kind` |
| POST | `/student/assets` | Student | Upload audio response |

## LeetCode

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| POST | `/leetcode/sync` | Staff | Sync stored statistics |
| GET | `/leetcode/stats` | Staff | List stored statistics |

## Adaptive

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| GET | `/adaptive/{examId}/next-question` | Student | Assign the next dynamic question |

## AI and Generation

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| POST | `/admin/ai/generate-questions` | Staff | Generate question drafts |
| POST | `/generation/pool/bulk` | Staff | Populate the question pool |

The current generator returns deterministic drafts. It is an integration point for
an external model provider.

## System

| Method | Path | Access | Description |
| ------ | ---- | ------ | ----------- |
| GET | `/admin/system/resources` | Staff | CPU, memory, disk, load, uptime |
| GET | `/healthz` | Public | Database connectivity |

## Verification

`backend/scripts/smoke_test.py` exercises the complete route surface. It is the
authoritative check for endpoint behavior.
