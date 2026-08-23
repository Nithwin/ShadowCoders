package attempts

import (
	"backend/pkg/middleware"
	"net/http"

	"gorm.io/gorm"
)

func RegisterRoutes(mux *http.ServeMux, db *gorm.DB) {
	h := &Handler{DB: db}

	// Protected handlers
	startAttemptHandler := middleware.AuthMiddleware(http.HandlerFunc(h.StartAttempt))
	getAttemptHandler := middleware.AuthMiddleware(http.HandlerFunc(h.GetAttemptByID))
	listAttemptsHandler := middleware.AuthMiddleware(http.HandlerFunc(h.ListStudentAttempts))
	saveResponsesHandler := middleware.AuthMiddleware(http.HandlerFunc(h.SaveResponses))
	submitAttemptHandler := middleware.AuthMiddleware(http.HandlerFunc(h.SubmitAttempt))

	adminListAttemptsHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.ListAllAdminAttempts)),
	)

	// API v1 routes
	mux.Handle("POST /api/v1/student/exams/{id}/start", startAttemptHandler)
	mux.Handle("POST /api/v1/student/attempts/start", startAttemptHandler)
	mux.Handle("GET /api/v1/student/attempts/{id}", getAttemptHandler)
	mux.Handle("GET /api/v1/student/attempts/{id}/results", getAttemptHandler)
	mux.Handle("GET /api/v1/student/attempts", listAttemptsHandler)
	mux.Handle("POST /api/v1/student/attempts/{id}/responses", saveResponsesHandler)
	mux.Handle("POST /api/v1/student/attempts/{id}/submit", submitAttemptHandler)

	// Admin submission management
	mux.Handle("GET /api/v1/admin/attempts", adminListAttemptsHandler)
	mux.Handle("GET /api/v1/admin/attempts/{id}", getAttemptHandler)
}
