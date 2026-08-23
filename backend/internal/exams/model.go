package exams

import (
	"time"
)

// Exam represents an exam with fixed questions and schedule settings
type Exam struct {
	ID                   string     `gorm:"primaryKey;type:uuid;default:gen_random_uuid()" json:"id"`
	Title                string     `gorm:"not null" json:"title"`
	Description          *string    `json:"description"`
	StartAt              time.Time  `gorm:"not null" json:"startAt"`
	EndAt                time.Time  `gorm:"not null" json:"endAt"`
	DurationMins         int        `gorm:"not null" json:"durationMins"`
	TimingMode           string     `gorm:"default:'OVERALL_ONLY'" json:"timingMode"`
	SectionLockPolicy    string     `gorm:"default:'NONE'" json:"sectionLockPolicy"`
	RandomizeQuestions   bool       `gorm:"default:false" json:"randomizeQuestions"`
	NegativeMarkPerWrong *float64   `json:"negativeMarkPerWrong"`
	Status               string     `gorm:"default:'DRAFT'" json:"status"` // DRAFT, PUBLISHED, CLOSED
	MaxAttempts          *int       `json:"maxAttempts"`
	AllowedLanguages     *string    `gorm:"type:text" json:"allowedLanguages"` // e.g. '["cpp", "python", "java"]'
	MaxTabSwitches       *int       `json:"maxTabSwitches"`
	ReleaseResults       bool       `gorm:"default:true" json:"releaseResults"`
	EnableProctoring     bool       `gorm:"default:false" json:"enableProctoring"`
	CreatedAt            time.Time  `json:"createdAt"`
	UpdatedAt            time.Time  `json:"updatedAt"`
	Questions            []Question `gorm:"foreignKey:ExamID" json:"questions,omitempty"`
}

// Question supports MCQ, CODING, and ESSAY types
type Question struct {
	ID               string    `gorm:"primaryKey;type:uuid;default:gen_random_uuid()" json:"id"`
	ExamID           *string   `gorm:"index" json:"examId"`
	Order            int       `gorm:"not null" json:"order"`
	Type             string    `gorm:"not null" json:"type"` // MCQ, CODING, ESSAY
	Points           float64   `gorm:"type:numeric(6,2);not null;default:1.0" json:"points"`
	Difficulty       string    `gorm:"default:'MEDIUM'" json:"difficulty"`
	Prompt           *string   `json:"prompt"`

	// MCQ specific fields
	Options          *string   `gorm:"type:text" json:"options"`          // JSON string: [{"id": "opt1", "text": "Option A"}]
	CorrectOptionIds *string   `gorm:"type:text" json:"correctOptionIds"` // JSON string: ["opt1"]

	// CODING specific fields
	StarterCode      *string   `json:"starterCode"`
	Testcases        *string   `gorm:"type:text" json:"testcases"` // JSON string: [{"input": "...", "expectedOutput": "..."}]

	// ESSAY specific fields
	WordLimit        *int      `json:"wordLimit"`
	MaxDurationSec   *int      `json:"maxDurationSec"`

	CreatedAt        time.Time `json:"createdAt"`
	UpdatedAt        time.Time `json:"updatedAt"`
}

// StudentExamResponse DTO formatted for the student dashboard
type StudentExamResponse struct {
	ID               string    `json:"id"`
	Title            string    `json:"title"`
	Description      *string   `json:"description"`
	StartAt          time.Time `json:"startAt"`
	EndAt            time.Time `json:"endAt"`
	DurationMins     int       `json:"durationMins"`
	Status           string    `json:"status"`
	MaxAttempts      *int      `json:"maxAttempts"`
	HasAttempt       bool      `json:"hasAttempt"`
	AttemptID        *string   `json:"attemptId"`
	AttemptStatus    *string   `json:"attemptStatus"`
	AttemptCount     int       `json:"attemptCount"`
	LatestScore      *float64  `json:"latestScore"`
	LatestMaxScore   *float64  `json:"latestMaxScore"`
	EnableProctoring bool      `json:"enableProctoring"`
}

type ApiMeta struct {
	Page       int   `json:"page"`
	PageSize   int   `json:"pageSize"`
	TotalCount int64 `json:"totalCount"`
	TotalPages int   `json:"totalPages"`
}

type StudentExamsListResponse struct {
	Data []StudentExamResponse `json:"data"`
	Meta ApiMeta               `json:"meta"`
}

type CreateExamRequest struct {
	Title                string           `json:"title"`
	Description          *string          `json:"description"`
	StartAt              string           `json:"startAt"`
	EndAt                string           `json:"endAt"`
	DurationMins         int              `json:"durationMins"`
	TimingMode           string           `json:"timingMode"`
	SectionLockPolicy    string           `json:"sectionLockPolicy"`
	RandomizeQuestions   bool             `json:"randomizeQuestions"`
	Status               string           `json:"status"`
	MaxAttempts          *int             `json:"maxAttempts"`
	MaxTabSwitches       *int             `json:"maxTabSwitches"`
	EnableProctoring     bool             `json:"enableProctoring"`
	Questions            []CreateQuestion `json:"questions"`
}

type CreateQuestion struct {
	Order            int      `json:"order"`
	Type             string   `json:"type"`
	Points           float64  `json:"points"`
	Prompt           *string  `json:"prompt"`
	Options          any      `json:"options"`
	CorrectOptionIds []string `json:"correctOptionIds"`
	StarterCode      *string  `json:"starterCode"`
	Testcases        any      `json:"testcases"`
}

type UpdateExamRequest struct {
	Title              *string `json:"title"`
	Description        *string `json:"description"`
	StartAt            *string `json:"startAt"`
	EndAt              *string `json:"endAt"`
	DurationMins       *int    `json:"durationMins"`
	Status             *string `json:"status"` // DRAFT, PUBLISHED, CLOSED
	MaxAttempts        *int    `json:"maxAttempts"`
	MaxTabSwitches     *int    `json:"maxTabSwitches"`
	EnableProctoring   *bool   `json:"enableProctoring"`
}

