package router

import (
	"backend/internal/auth"
	"backend/internal/health"
	"net/http"

	"gorm.io/gorm"
)

// RegisterRoutes - registers and manages all the routes
func RegisterRoutes(mux *http.ServeMux, db *gorm.DB) {

	health.RegisterRoutes(mux)
	auth.RegisterRoutes(mux, db)
}
