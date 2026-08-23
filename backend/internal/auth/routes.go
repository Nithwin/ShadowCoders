package auth

import (
	"net/http"

	"gorm.io/gorm"
)

func RegisterRoutes(mux *http.ServeMux, db *gorm.DB) {
	h := &AuthHandler{DB: db}

	mux.HandleFunc("POST /api/v1/auth/register", h.Register)
	mux.HandleFunc("POST /api/v1/auth/login", h.Login)
	mux.HandleFunc("POST /api/v1/auth/logout", h.Logout)
	mux.HandleFunc("POST /api/v1/auth/refresh", h.Refresh)
	mux.HandleFunc("GET /api/v1/auth/me", h.Me)
	handler := func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("[]"))
	}
	mux.HandleFunc("GET /api/v1/notifications", handler)
	mux.HandleFunc("GET /api/notifications", handler)
	mux.HandleFunc("GET /notifications", handler)
	mux.HandleFunc("GET /api/v1/student/attempts", handler)
	mux.HandleFunc("GET /student/attempts", handler)
}
