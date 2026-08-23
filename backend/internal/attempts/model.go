package attempts

import (
	"backend/internal/auth"
	"backend/internal/exams"
	"time"
)

// Attempt tracks student test session
type Attempt struct {
	ID                     string     `gorm:"primaryKey;type:uuid;default:gen_random_uuid()" json:"id"`
	ExamID                 string     `gorm:"index;not null" json:"examId"`
	StudentID              string     `gorm:"index;not null" json:"studentId"`
	AttemptNo              int        `gorm:"default:1" json:"attemptNo"`
	StartedAt              time.Time  `gorm:"default:now()" json:"startedAt"`
	SubmittedAt            *time.Time `json:"submittedAt"`
	Status                 string     `gorm:"default:'IN_PROGRESS'" json:"status"` // IN_PROGRESS, SUBMITTED
	Score                  *float64   `gorm:"type:numeric(8,2)" json:"score"`
	MaxScore               *float64   `gorm:"type:numeric(8,2)" json:"maxScore"`
	TimeSpentSec           int        `gorm:"default:0" json:"timeSpentSec"`
	SubmissionReason       *string    `json:"submissionReason"`
	EyeTrackingViolations  int        `gorm:"default:0" json:"eyeTrackingViolations"`
	HeadTrackingViolations int        `gorm:"default:0" json:"headTrackingViolations"`
	CreatedAt              time.Time  `json:"createdAt"`

	Exam      exams.Exam  `gorm:"foreignKey:ExamID" json:"exam"`
	Student   auth.User   `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	Responses []Response `gorm:"foreignKey:AttemptID" json:"responses"`
}

// Response records individual answer per question
type Response struct {
	ID              string    `gorm:"primaryKey;type:uuid;default:gen_random_uuid()" json:"id"`
	AttemptID       string    `gorm:"index;not null" json:"attemptId"`
	QuestionID      string    `gorm:"index;not null" json:"questionId"`
	Type            string    `gorm:"not null" json:"type"` // MCQ, CODING, ESSAY
	ChosenOptionIds *string   `gorm:"type:text" json:"chosenOptionIds"` // MCQ chosen options
	Code            *string   `json:"code"`                             // CODING solution code
	Language        *string   `json:"language"`                         // Programming language used
	TextAnswer      *string   `json:"textAnswer"`                       // ESSAY answer
	EarnedPoints    *float64  `gorm:"type:numeric(6,2)" json:"earnedPoints"`
	Verdict         *string   `json:"verdict"`                          // e.g. "ACCEPTED", "WRONG_ANSWER"
	CreatedAt       time.Time `json:"createdAt"`
	UpdatedAt       time.Time `json:"updatedAt"`
}

type SaveResponsePayload struct {
	QuestionID      string   `json:"questionId"`
	Type            string   `json:"type"`
	ChosenOptionIds []string `json:"chosenOptionIds"`
	Code            *string  `json:"code"`
	Language        *string  `json:"language"`
	TextAnswer      *string  `json:"textAnswer"`
}

type SaveResponsesRequest struct {
	Responses []SaveResponsePayload `json:"responses"`
}

type SubmitAttemptRequest struct {
	Reason string `json:"reason"`
}
