package exams

import (
	"backend/pkg/middleware"
	"net/http"

	"gorm.io/gorm"
)

func RegisterRoutes(mux *http.ServeMux, db *gorm.DB) {
	h := &Handler{DB: db}

	// Protected student endpoints
	studentExamsHandler := middleware.AuthMiddleware(http.HandlerFunc(h.GetStudentExams))
	studentExamByIDHandler := middleware.AuthMiddleware(http.HandlerFunc(h.GetStudentExamByID))

	// Protected admin endpoint
	adminCreateExamHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.CreateAdminExam)),
	)

	// API v1 endpoints
	mux.Handle("GET /api/v1/student/exams", studentExamsHandler)
	mux.Handle("GET /api/v1/student/exams/{id}", studentExamByIDHandler)
	mux.Handle("POST /api/v1/admin/exams", adminCreateExamHandler)

	// Dual-path support for frontend compatibility
	mux.Handle("GET /student/exams", studentExamsHandler)
	mux.Handle("GET /student/exams/{id}", studentExamByIDHandler)
	mux.Handle("POST /admin/exams", adminCreateExamHandler)
}
