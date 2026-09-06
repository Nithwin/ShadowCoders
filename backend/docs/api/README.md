# API Documentation Directory

Welcome to the API specification for the Exam Portal Go backend service.

- **Base URL (Development):** `http://localhost:8080`
- **Port:** `8080` (configured via `PORT` in `backend/.env`)
- **Format:** `application/json`

---

## 🔐 Global Authentication

Endpoints requiring authentication expect a JSON Web Token (JWT) in the `Authorization` request header:

```http
Authorization: Bearer <access_token>
```

- **Access Token:** 15-minute validity, HS256 algorithm.
- **Refresh Token:** 7-day validity, opaque token saved in PostgreSQL.

---

## 📚 API Modules

API endpoints are organized into dedicated documentation files by domain:

| Module | Endpoints Covered | Status | Documentation Link |
|:---|:---|:---:|:---|
| **Authentication & Health** | `/healthz`, `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/refresh`, CORS | ✅ Active | 👉 **[auth.md](./auth.md)** |

*(Additional module specifications like `users.md`, `exams.md`, and `questions.md` will be added here as they are implemented).*

---

## ⚡ Quick Test

Verify the API service is reachable:

```bash
curl -i http://localhost:8080/healthz
```

Expected response (`200 OK`):
```json
{
  "status": "ok"
}
```
