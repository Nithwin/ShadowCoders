package analytics

import (
	"gorm.io/gorm"
)

type Handler struct {
	db *gorm.DB
}

func NewHandler(db *gorm.DB) *Handler {
	return &Handler{db: db}
}

// TODO: Implement analytics handlers (GetOverview, GetExamLeaderboard, etc.)
