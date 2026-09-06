package auth

import (
	"net/http"

	"gorm.io/gorm"
)

func RegisterRoutes(mux *http.ServeMux, db *gorm.DB) {
	handler := NewAuthHandler(db)
	mux.HandleFunc("POST /api/v1/register", handler.RegisterUser)
	mux.HandleFunc("POST /api/v1/login", handler.LoginUser)
}
