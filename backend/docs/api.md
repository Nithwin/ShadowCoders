# API Documentation

Comprehensive API documentation for the Exam Portal Go backend service.

- **Base URL (Local Development):** `http://localhost:8080`
- **Default Port:** `8080` (configured via `PORT` in `.env`)
- **Content Type:** `application/json`

---

## 📌 Currently Implemented Endpoints

The following endpoints are implemented, tested, and actively running on the backend:

| Method | Endpoint | Auth Required | Description | Status |
| :--- | :--- | :---: | :--- | :---: |
| `GET` | [`/healthz`](#1-get-healthz) | No | Service health check | ✅ Active |
| `POST` | [`/api/v1/register`](#2-post-apiv1register) | No | Register a new Student account | ✅ Active |
| `POST` | [`/api/v1/login`](#3-post-apiv1login) | No | Authenticate user & issue Access and Refresh tokens | ✅ Active |
| `OPTIONS` | [`/api/v1/*`](#4-options-apiv1-cors-preflight) | No | CORS preflight handler for cross-origin requests | ✅ Active |

---

## 🔐 Authentication Overview

The backend uses **JWT (JSON Web Tokens)** for stateless authentication and **opaque refresh tokens** for session renewal:

- **Access Token:** Short-lived JWT (15-minute expiration), signed using `HS256` with `JWT_SECRET`. Contains claims:
  ```json
  {
    "user_id": 11,
    "role": "Student",
    "exp": 1788675350,
    "iat": 1788674450
  }
  ```
- **Refresh Token:** High-entropy base64 string, stored in PostgreSQL with a 7-day expiration.
- **Authorization Header Format:**
  ```http
  Authorization: Bearer <access_token>
  ```

---

## 📡 Detailed Endpoint Specifications

### 1. `GET /healthz`

Health check endpoint to verify backend service and routing availability.

#### Request
- **Method:** `GET`
- **URL:** `http://localhost:8080/healthz`
- **Headers:** None required

#### cURL Example
```bash
curl -i http://localhost:8080/healthz
```

#### Responses

##### `200 OK` (Service Healthy)
```json
{
  "status": "ok"
}
```

---

### 2. `POST /api/v1/register`

Registers a new student user. Role assignment is restricted to `Student` for public registration.

#### Request
- **Method:** `POST`
- **URL:** `http://localhost:8080/api/v1/register`
- **Headers:**
  ```http
  Content-Type: application/json
  ```
- **Request Body Parameters:**

| Field | Type | Required | Description | Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `email` | `string` | **Yes** | User's email address | Valid email format, unique |
| `name` | `string` | **Yes** | Full name of the user | Non-empty |
| `password` | `string` | **Yes** | Plaintext password | Minimum 6 characters |
| `reg_no` | `string` | No | College registration number | Unique if provided |
| `role` | `string` | No | Role of user | Defaults to `"Student"`. Only `"Student"` allowed |
| `dob` | `string` | No | Date of birth | Supported formats: `YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY`, `YYYY/MM/DD`. Minimum age: 17 years |
| `year` | `integer` | No | Academic registration year | Between `2000` and `Current Year + 1` |

#### Sample Request Body
```json
{
  "email": "student@example.com",
  "name": "Alex Johnson",
  "password": "password123",
  "reg_no": "24CS055",
  "role": "Student",
  "dob": "2002-05-14",
  "year": 2024
}
```

#### cURL Example
```bash
curl -i -X POST http://localhost:8080/api/v1/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "student@example.com",
    "name": "Alex Johnson",
    "password": "password123",
    "reg_no": "24CS055",
    "role": "Student",
    "dob": "2002-05-14",
    "year": 2024
  }'
```

#### Responses

##### `201 Created` (Registration Successful)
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
- **Missing or Invalid Email:**
  ```json
  { "error": "Email is required" }
  ```
  ```json
  { "error": "Invalid email format" }
  ```
- **Missing Name:**
  ```json
  { "error": "Name is required" }
  ```
- **Short Password:**
  ```json
  { "error": "Password must be at least 6 characters" }
  ```
- **Unauthorized Role Assignment (e.g. attempting `"role": "Staff"` or `"Admin"`):**
  ```json
  { "error": "Only student registration is allowed" }
  ```
- **Invalid Registration Year:**
  ```json
  { "error": "Invalid registration year" }
  ```
- **Invalid Date of Birth:**
  ```json
  { "error": "invalid date format for dob, expected YYYY-MM-DD or DD/MM/YYYY" }
  ```
  ```json
  { "error": "Invalid date of birth" }
  ```

##### `409 Conflict` (Duplicate Resource)
- **Email already exists:**
  ```json
  { "error": "User with this email already exists" }
  ```
- **Registration Number already exists:**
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

### 3. `POST /api/v1/login`

Authenticates a user with email and password, returning a JWT access token and a refresh token.

#### Request
- **Method:** `POST`
- **URL:** `http://localhost:8080/api/v1/login`
- **Headers:**
  ```http
  Content-Type: application/json
  ```
- **Request Body Parameters:**

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `email` | `string` | **Yes** | Registered user email address |
| `password` | `string` | **Yes** | User password |

#### Sample Request Body
```json
{
  "email": "student@example.com",
  "password": "password123"
}
```

#### cURL Example
```bash
curl -i -X POST http://localhost:8080/api/v1/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "student@example.com",
    "password": "password123"
  }'
```

#### Responses

##### `200 OK` (Login Successful)
```json
{
  "message": "Login successful",
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": {
    "id": 1,
    "user_id": 1,
    "token": "nhXK9k8XoLGNV0lNWv6zAI6YA1rvq_bC-sbKo-Jl9cg=",
    "ExpiresAt": "2026-09-13T11:30:50.936684+05:30",
    "CreatedAt": "2026-09-06T11:30:50.936684+05:30"
  }
}
```

##### `400 Bad Request` (Invalid Request Format)
- **Empty or malformed body:**
  ```json
  { "error": "Invalid request payload" }
  ```
- **Missing email:**
  ```json
  { "error": "Email is required" }
  ```
- **Invalid email format:**
  ```json
  { "error": "Invalid email format" }
  ```
- **Missing password:**
  ```json
  { "error": "Password is required" }
  ```

##### `401 Unauthorized` (Authentication Failure)
- **User does not exist:**
  ```json
  { "error": "User not found" }
  ```
- **Incorrect password:**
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

### 4. `OPTIONS /api/v1/*` (CORS Preflight)

Handles browser preflight checks for all cross-origin HTTP requests.

#### Request
- **Method:** `OPTIONS`
- **URL:** `http://localhost:8080/api/v1/register`, `http://localhost:8080/api/v1/login`, etc.
- **Headers:**
  ```http
  Origin: http://localhost:5173
  Access-Control-Request-Method: POST
  Access-Control-Request-Headers: Content-Type, Authorization
  ```

#### cURL Example
```bash
curl -i -X OPTIONS http://localhost:8080/api/v1/login \
  -H "Origin: http://localhost:5173" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type, Authorization"
```

#### Response

##### `204 No Content`
- **Status Code:** `204 No Content`
- **Headers Returned:**
  ```http
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
  Access-Control-Allow-Headers: Content-Type, Authorization
  Access-Control-Allow-Credentials: true
  ```
- **Body:** Empty

---

## 🛡️ Middleware Reference

The backend provides reusable HTTP middleware in `internal/middleware/`:

### 1. `CORS` Middleware (`internal/middleware/cors.go`)
- Injected globally on the HTTP server in `cmd/server/main.go`.
- Configures CORS headers and intercepts `OPTIONS` preflight requests, immediately returning `204 No Content`.

### 2. `RequireAuth` Middleware (`internal/middleware/auth.go`)
- Secures private endpoints requiring a valid JWT access token.
- Extracts `Bearer <token>` from the `Authorization` header.
- Validates token authenticity and expiration.
- Injects validated user claims (`*jwt.Claims`) into the request context using type-safe context key `claimsKey`.
- Retrieve authenticated user in any handler via:
  ```go
  claims, ok := middleware.GetUserClaims(r)
  ```
