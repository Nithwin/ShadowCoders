package analytics

import (
	"backend/pkg/middleware"
	"net/http"

	"gorm.io/gorm"
)

func RegisterRoutes(mux *http.ServeMux, db *gorm.DB) {
	h := &Handler{DB: db}

	adminOverviewHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.GetOverview)),
	)
	adminLeaderboardHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.GetLeaderboard)),
	)

	// API v1 routes
	mux.Handle("GET /api/v1/admin/overview", adminOverviewHandler)
	mux.Handle("GET /api/v1/admin/analytics/overview", adminOverviewHandler)
	mux.Handle("GET /api/v1/admin/analytics/leaderboard", adminLeaderboardHandler)

	// Dual-path routes
	mux.Handle("GET /admin/overview", adminOverviewHandler)
	mux.Handle("GET /admin/analytics/overview", adminOverviewHandler)
	mux.Handle("GET /admin/analytics/leaderboard", adminLeaderboardHandler)
}
