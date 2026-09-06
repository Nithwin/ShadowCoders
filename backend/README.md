# Exam Portal Backend Service

High-performance, modular backend API service for the Exam Portal, built with **Go (Golang)**, **GORM**, and **PostgreSQL**.

---

## 🛠️ Tech Stack

- **Language:** Go 1.26
- **Router:** Go Standard Library `net/http.ServeMux` (enhanced Go 1.22+ routing)
- **ORM:** [GORM](https://gorm.io/) with PostgreSQL driver (`gorm.io/driver/postgres`)
- **Database:** PostgreSQL 16
- **Authentication:** Stateless JWT (`github.com/golang-jwt/jwt/v5`) + PostgreSQL-backed Refresh Tokens
- **Password Hashing:** `golang.org/x/crypto/bcrypt`

---

## 📁 Architecture & Folder Structure

The backend adheres to standard Go clean architecture conventions:

```
backend/
├── cmd/
│   └── server/
│       └── main.go          # Application entrypoint, server lifecycle & graceful shutdown
├── internal/                # Private application packages
│   ├── auth/                # Authentication domain (handlers, repository, models)
│   │   ├── auth.go          # HTTP Handlers (RegisterUser, LoginUser)
│   │   ├── model.go         # GORM database entities & request/response DTOs
│   │   ├── repo.go          # Database queries & transactions
│   │   └── router.go        # Route registrations for /api/v1/auth
│   ├── health/              # Health check domain
│   │   ├── health.go        # Health handler
│   │   └── router.go        # Route registration for /healthz
│   ├── middleware/          # HTTP Middlewares
│   │   ├── auth.go          # JWT verification & typed context injection
│   │   └── cors.go          # Global CORS & OPTIONS preflight handler
│   └── router/              # Central router configuration
│       └── router.go        # Registers all domain route groups
├── pkg/                     # Reusable helper packages
│   ├── database/
│   │   └── postgres.go      # GORM database connection manager
│   └── jwt/
│       └── jwt.go           # Access and Refresh token generation & validation
├── docker-compose.yaml      # Local PostgreSQL container definition
├── .env.example             # Environment configuration template
├── go.mod                   # Go module dependencies
├── README.md                # This file (Backend Developer Guide)
└── docs/
    └── api/
        ├── README.md        # Central API module directory & index
        └── auth.md          # Authentication & health endpoints specification
```

---

## 🚀 Quick Start

### 1. Prerequisites
- **Go**: 1.22+ (tested on Go 1.26)
- **Docker & Docker Compose**: For local PostgreSQL database

### 2. Environment Configuration
Copy the example environment file:
```bash
cp .env.example .env
```
Ensure your `.env` matches your database and port configuration:
```env
PORT=8080
DB_HOST=127.0.0.1
DB_PORT=5433
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=examportal
DB_SSLMODE=disable
JWT_SECRET=your-super-secret-jwt-key
```

### 3. Start PostgreSQL Database
```bash
docker compose up -d
```

### 4. Run the Server
```bash
go run ./cmd/server/
```
The server will automatically connect to PostgreSQL, run auto-migrations, and start listening on `http://localhost:8080`.

### 5. Build Binary for Production
```bash
go build -o bin/server ./cmd/server/
./bin/server
```

---

## 📡 API Reference

For complete request schemas, response examples, error codes, and curl commands, refer to:
👉 **[API Documentation Index (docs/api/README.md)](./docs/api/README.md)**  
👉 **[Authentication & Health API (docs/api/auth.md)](./docs/api/auth.md)**

### Currently Implemented Endpoints:

| Method | Route | Description | Auth Required |
|:---|:---|:---|:---:|
| `GET` | `/healthz` | Service health status | No |
| `POST` | `/api/v1/auth/register` | Student self-registration | No |
| `POST` | `/api/v1/auth/login` | User login (returns access & refresh tokens) | No |
| `POST` | `/api/v1/auth/refresh` | Renew access token using refresh token | No |
| `OPTIONS` | `/api/v1/*` | CORS preflight handler (returns `204 No Content`) | No |

---

## 🛡️ Middlewares

The backend includes built-in middlewares in `internal/middleware/`:

- **CORS (`cors.go`)**: Applied globally to all requests in `main.go`. Automatically adds access control headers and handles `OPTIONS` preflight requests with `204 No Content`.
- **RequireAuth (`auth.go`)**: Validates the `Authorization: Bearer <access_token>` header. Injects parsed claims into the request context using type-safe context keys:
  ```go
  claims, ok := middleware.GetUserClaims(r)
  ```
