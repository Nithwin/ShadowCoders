# Authentication & Health API

Specifications and sample payloads for all authentication and service health endpoints.

- **Base URL:** `http://localhost:8080`
- **Module Path:** `/api/v1/auth`

---

## 📌 Endpoints Summary

| Method | Endpoint | Auth | Description | Status |
| :--- | :--- | :---: | :--- | :---: |
| `GET` | [`/healthz`](#1-service-health-check) | No | Service health status check | ✅ Active |
| `POST` | [`/api/v1/auth/register`](#2-student-registration) | No | Register a new Student account | ✅ Active |
| `POST` | [`/api/v1/auth/login`](#3-user-login) | No | Authenticate user & issue tokens | ✅ Active |
| `POST` | [`/api/v1/auth/refresh`](#4-refresh-access-token) | No | Renew expired access token using refresh token | 📝 In Progress |
| `OPTIONS` | [`/api/v1/*`](#5-cors-preflight) | No | Browser preflight handler | ✅ Active |

---

## 📡 Endpoints Specification

### 1. Service Health Check

Verify that the Go server is running and accepting incoming connections.

- **Method:** `GET`
- **Path:** `/healthz`
- **Auth Required:** No

#### Request Example
```bash
curl -i http://localhost:8080/healthz
```

#### Response (`200 OK`)
```json
{
  "status": "ok"
}
```

---

### 2. Student Registration

Self-registration for students. The `role` field is strictly limited to `"Student"` on this public endpoint.

- **Method:** `POST`
- **Path:** `/api/v1/auth/register`
- **Auth Required:** No
- **Headers:** `Content-Type: application/json`

#### Request Body Schema

| Field | Type | Required | Description | Validation Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `email` | `string` | **Yes** | Student email address | Valid email address, unique |
| `name` | `string` | **Yes** | Full name | Non-empty |
| `password` | `string` | **Yes** | Account password | Minimum 6 characters |
| `reg_no` | `string` | No | College registration number | Unique across all students |
| `role` | `string` | No | Account role | Defaults to `"Student"`. Only `"Student"` allowed |
| `dob` | `string` | No | Date of birth | Supported: `YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY`. Age must be >= 17 |
| `year` | `integer` | No | Registration year | Between `2000` and `Current Year + 1` |

#### Sample Request
```json
{
  "email": "student@example.com",
  "name": "Alex Johnson",
  "password": "securepassword123",
  "reg_no": "24CS055",
  "role": "Student",
  "dob": "2002-05-14",
  "year": 2024
}
```

#### cURL Command
```bash
curl -i -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "student@example.com",
    "name": "Alex Johnson",
    "password": "securepassword123",
    "reg_no": "24CS055",
    "role": "Student",
    "dob": "2002-05-14",
    "year": 2024
  }'
```

#### Responses

##### `201 Created` (Success)
```json
{
  "message": "User Created Successfully",
  "user": {
    "id": 1,
    "email": "student@example.com",
    "name": "Alex Johnson",
    "reg_no": "24CS055",
    "year": 2024,
    "dob": "2002-05-14",
    "created_at": "2026-09-06T11:30:47.291106+05:30",
    "updated_at": "2026-09-06T11:30:47.291106+05:30",
    "role": "Student"
  }
}
```

##### `400 Bad Request` (Validation Errors)
- **Invalid Payload:**
  ```json
  { "error": "Invalid request payload" }
  ```
- **Email Validation:**
  ```json
  { "error": "Email is required" }
  ```
  ```json
  { "error": "Invalid email format" }
  ```
- **Name Validation:**
  ```json
  { "error": "Name is required" }
  ```
- **Password Length:**
  ```json
  { "error": "Password must be at least 6 characters" }
  ```
- **Unauthorized Role (e.g. attempting `"Staff"` or `"Admin"`):**
  ```json
  { "error": "Only student registration is allowed" }
  ```
- **Registration Year Out of Range:**
  ```json
  { "error": "Invalid registration year" }
  ```
- **Invalid or Underage Date of Birth:**
  ```json
  { "error": "invalid date format for dob, expected YYYY-MM-DD or DD/MM/YYYY" }
  ```
  ```json
  { "error": "Invalid date of birth" }
  ```

##### `409 Conflict` (Duplicate Resource)
- **Duplicate Email:**
  ```json
  { "error": "User with this email already exists" }
  ```
- **Duplicate Registration Number:**
  ```json
  { "error": "User with this registration number already exists" }
  ```

##### `500 Internal Server Error`
```json
{
  "error": "Failed to create user"
}
```

---

### 3. User Login

Authenticates user credentials and generates a short-lived Access Token (15 min) and persistent Refresh Token (7 days).

- **Method:** `POST`
- **Path:** `/api/v1/auth/login`
- **Auth Required:** No
- **Headers:** `Content-Type: application/json`

#### Request Body Schema

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `email` | `string` | **Yes** | Registered user email address |
| `password` | `string` | **Yes** | User password |

#### Sample Request
```json
{
  "email": "student@example.com",
  "password": "securepassword123"
}
```

#### cURL Command
```bash
curl -i -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "student@example.com",
    "password": "securepassword123"
  }'
```

#### Responses

##### `200 OK` (Login Successful)
```json
{
  "message": "Login successful",
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoxLCJyb2xlIjoiU3R1ZGVudCIsImV4cCI6MTc4ODY3NTM1MCwiaWF0IjoxNzg4Njc0NDUwfQ.XkwbHZpxUbgdsZYCf_WKeHYJFJX2gaDUu9cLdUkszzQ",
  "refresh_token": {
    "id": 1,
    "user_id": 1,
    "token": "nhXK9k8XoLGNV0lNWv6zAI6YA1rvq_bC-sbKo-Jl9cg=",
    "ExpiresAt": "2026-09-13T11:30:50.936684+05:30",
    "CreatedAt": "2026-09-06T11:30:50.936684+05:30"
  }
}
```

##### `400 Bad Request` (Invalid Inputs)
- **Invalid Payload:**
  ```json
  { "error": "Invalid request payload" }
  ```
- **Missing Email:**
  ```json
  { "error": "Email is required" }
  ```
- **Invalid Email Format:**
  ```json
  { "error": "Invalid email format" }
  ```
- **Missing Password:**
  ```json
  { "error": "Password is required" }
  ```

##### `401 Unauthorized` (Authentication Failure)
- **User Not Found:**
  ```json
  { "error": "User not found" }
  ```
- **Incorrect Password:**
  ```json
  { "error": "Invalid credentials" }
  ```

##### `500 Internal Server Error`
```json
{
  "error": "Internal server error"
}
```

---

### 4. Refresh Access Token

Allows the client to obtain a new short-lived JWT access token when the current access token has expired, without asking the user to re-enter their credentials.

- **Method:** `POST`
- **Path:** `/api/v1/auth/refresh`
- **Auth Required:** No (uses refresh token in body)
- **Headers:** `Content-Type: application/json`

#### Request Body Schema

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `refresh_token` | `string` | **Yes** | The opaque refresh token string received during login |

#### Sample Request
```json
{
  "refresh_token": "nhXK9k8XoLGNV0lNWv6zAI6YA1rvq_bC-sbKo-Jl9cg="
}
```

#### cURL Command
```bash
curl -i -X POST http://localhost:8080/api/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refresh_token": "nhXK9k8XoLGNV0lNWv6zAI6YA1rvq_bC-sbKo-Jl9cg="
  }'
```

#### Responses

##### `200 OK` (Token Refreshed)
```json
{
  "message": "Token refreshed successfully",
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoxLCJyb2xlIjoiU3R1ZGVudCIsImV4cCI6MTc4ODY3NjI1MCwiaWF0IjoxNzg4Njc1MzUwfQ.newSignatureHere..."
}
```

##### `400 Bad Request`
```json
{
  "error": "Refresh token is required"
}
```

##### `401 Unauthorized`
```json
{
  "error": "Invalid or expired refresh token"
}
```

##### `500 Internal Server Error`
```json
{
  "error": "Internal server error"
}
```

---

### 5. CORS Preflight

Automatic preflight responder for browser cross-origin requests.

- **Method:** `OPTIONS`
- **Path:** `/api/v1/*`
- **Auth Required:** No

#### Request Example
```bash
curl -i -X OPTIONS http://localhost:8080/api/v1/auth/login \
  -H "Origin: http://localhost:5173" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type, Authorization"
```

#### Response (`204 No Content`)
- **Status Code:** `204 No Content`
- **Headers:**
  ```http
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
  Access-Control-Allow-Headers: Content-Type, Authorization
  Access-Control-Allow-Credentials: true
  ```
- **Body:** Empty
