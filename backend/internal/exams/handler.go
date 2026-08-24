package exams

import (
	"gorm.io/gorm"
)

// Handler holds the database instance for exam operations.
type Handler struct {
	DB *gorm.DB
}

func NewHandler(db *gorm.DB) *Handler {
	return &Handler{DB: db}
}

// TODO: Implement your exam handlers (GetStudentExams, GetExamByID, CreateAdminExam, UpdateAdminExam, DeleteAdminExam, etc.)
