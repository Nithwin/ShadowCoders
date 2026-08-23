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

	// Protected admin endpoints
	adminListExamsHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.GetAdminExams)),
	)
	adminGetExamByIDHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.GetAdminExamByID)),
	)
	adminCreateExamHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.CreateAdminExam)),
	)
	adminUpdateExamHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.UpdateAdminExam)),
	)
	adminDeleteExamHandler := middleware.AuthMiddleware(
		middleware.RequireRole("ADMIN", "STAFF")(http.HandlerFunc(h.DeleteAdminExam)),
	)

	// API v1 endpoints
	mux.Handle("GET /api/v1/student/exams", studentExamsHandler)
	mux.Handle("GET /api/v1/student/exams/{id}", studentExamByIDHandler)
	mux.Handle("GET /api/v1/admin/exams", adminListExamsHandler)
	mux.Handle("GET /api/v1/admin/exams/{id}", adminGetExamByIDHandler)
	mux.Handle("POST /api/v1/admin/exams", adminCreateExamHandler)
	mux.Handle("PUT /api/v1/admin/exams/{id}", adminUpdateExamHandler)
	mux.Handle("DELETE /api/v1/admin/exams/{id}", adminDeleteExamHandler)
}
