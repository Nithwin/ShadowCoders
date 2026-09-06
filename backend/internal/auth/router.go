package auth

import (
	"net/http"

	"gorm.io/gorm"
)

func RegisterRoutes(mux *http.ServeMux, db *gorm.DB) {
	handler := NewAuthHandler(db)
	mux.HandleFunc("POST /api/v1/auth/register", handler.RegisterUser)
	mux.HandleFunc("POST /api/v1/auth/login", handler.LoginUser)
	mux.HandleFunc("POST /api/v1/auth/refresh", handler.RefreshToken)

}
