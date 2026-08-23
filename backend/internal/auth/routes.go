package auth

import (
	"net/http"

	"gorm.io/gorm"
)

func RegisterRoutes(mux *http.ServeMux, db *gorm.DB) {
	h := &AuthHandler{DB: db}

	mux.HandleFunc("POST /api/v1/auth/register", h.Register)
}
