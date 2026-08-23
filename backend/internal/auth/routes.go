package auth

import (
	"backend/pkg/middleware"
	"net/http"

	"gorm.io/gorm"
)

func RegisterRoutes(mux *http.ServeMux, db *gorm.DB) {
	h := &AuthHandler{DB: db}

	// Public auth endpoints
	mux.HandleFunc("POST /api/v1/auth/register", h.Register)
	mux.HandleFunc("POST /api/v1/auth/login", h.Login)
	mux.HandleFunc("POST /api/v1/auth/logout", h.Logout)
	mux.HandleFunc("POST /api/v1/auth/refresh", h.Refresh)
	mux.HandleFunc("GET /api/v1/auth/me", h.Me)

	// Protected user endpoint
	changePasswordHandler := middleware.AuthMiddleware(http.HandlerFunc(h.ChangePassword))
	mux.Handle("POST /api/v1/auth/change-password", changePasswordHandler)

	// Admin User Management endpoints
	adminUsersHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.ListUsers)),
	)
	adminGetUserHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.GetUserByID)),
	)
	adminCreateUserHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.CreateUser)),
	)
	adminUpdateUserHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.UpdateUser)),
	)
	adminDeleteUserHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.DeleteUser)),
	)

	mux.Handle("GET /api/v1/admin/users", adminUsersHandler)
	mux.Handle("GET /api/v1/admin/users/{id}", adminGetUserHandler)
	mux.Handle("POST /api/v1/admin/users", adminCreateUserHandler)
	mux.Handle("PUT /api/v1/admin/users/{id}", adminUpdateUserHandler)
	mux.Handle("DELETE /api/v1/admin/users/{id}", adminDeleteUserHandler)
}
