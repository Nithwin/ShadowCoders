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
	ID         string  `gorm:"primaryKey;type:uuid;default:gen_random_uuid()" json:"id"`
	ExamID     *string `gorm:"index" json:"examId"`
	Order      int     `gorm:"not null" json:"order"`
	Type       string  `gorm:"not null" json:"type"` // MCQ, CODING, ESSAY
	Points     float64 `gorm:"type:numeric(6,2);not null;default:1.0" json:"points"`
	Difficulty string  `gorm:"default:'MEDIUM'" json:"difficulty"`
	Prompt     *string `json:"prompt"`

	// MCQ specific fields
	Options          *string `gorm:"type:text" json:"options"`          // JSON string: [{"id": "opt1", "text": "Option A"}]
	CorrectOptionIds *string `gorm:"type:text" json:"correctOptionIds"` // JSON string: ["opt1"]

	// CODING specific fields
	StarterCode *string `json:"starterCode"`
	Testcases   *string `gorm:"type:text" json:"testcases"` // JSON string: [{"input": "...", "expectedOutput": "..."}]

	// ESSAY specific fields
	WordLimit      *int `json:"wordLimit"`
	MaxDurationSec *int `json:"maxDurationSec"`

	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}
