package models

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"time"

	"github.com/lib/pq"
)

// JSON is a jsonb/scalar JSON column that marshals transparently.
type JSON json.RawMessage

func (j JSON) Value() (driver.Value, error) {
	if len(j) == 0 {
		return nil, nil
	}
	return string(j), nil
}

func (j *JSON) Scan(value any) error {
	if value == nil {
		*j = nil
		return nil
	}
	switch v := value.(type) {
	case []byte:
		*j = append((*j)[0:0], v...)
	case string:
		*j = JSON(v)
	default:
		return fmt.Errorf("unsupported JSON value type %T", value)
	}
	return nil
}

func (j JSON) MarshalJSON() ([]byte, error) {
	if len(j) == 0 {
		return []byte("null"), nil
	}
	return j, nil
}

func (j *JSON) UnmarshalJSON(b []byte) error {
	*j = append((*j)[0:0], b...)
	return nil
}

func (j JSON) IsEmpty() bool { return len(j) == 0 }

func (j JSON) String() string { return string(j) }

// StringArray maps a PostgreSQL text[] column.
type StringArray = pq.StringArray

// Enumerated values (stored as text to keep migrations simple).
const (
	RoleStudent = "STUDENT"
	RoleStaff   = "STAFF"
	RoleAdmin   = "ADMIN"

	ExamDraft     = "DRAFT"
	ExamPublished = "PUBLISHED"
	ExamClosed    = "CLOSED"

	AttemptInProgress = "IN_PROGRESS"
	AttemptSubmitted  = "SUBMITTED"

	QTypeMCQ       = "MCQ"
	QTypeCoding    = "CODING"
	QTypeEssay     = "ESSAY"
	QTypeSpeaking  = "SPEAKING"
	QTypeListening = "LISTENING"
	QTypeFill      = "FILL"
	QTypeReading   = "READING"
	QTypeSQL       = "SQL"

	QuestionActive      = "ACTIVE"
	QuestionInvalidated = "INVALIDATED"

	ReportOpen     = "OPEN"
	ReportResolved = "RESOLVED"
	ReportIgnored  = "IGNORED"

	RedeemPending   = "PENDING"
	RedeemApproved  = "APPROVED"
	RedeemRejected  = "REJECTED"
	RedeemCompleted = "COMPLETED"

	TimingOverall    = "OVERALL_ONLY"
	TimingPerSection = "PER_SECTION_ONLY"
	TimingBoth       = "BOTH"

	SectionLockNone     = "NONE"
	SectionLockComplete = "LOCK_ON_COMPLETE"
	SectionLockLinear   = "LINEAR_NO_BACKTRACK"

	SectionNotStarted = "NOT_STARTED"
	SectionInProgress = "IN_PROGRESS"
	SectionCompleted  = "COMPLETED"
	SectionLocked     = "LOCKED"

	SubmissionNormal = "NORMAL"
	SubmissionAuto   = "AUTO"

	ExamModeStandard = "STANDARD"
	ExamModeDynamic  = "DYNAMIC"

	DifficultyVeryEasy = "VERY_EASY"
	DifficultyEasy     = "EASY"
	DifficultyMedium   = "MEDIUM"
	DifficultyHard     = "HARD"
)

type User struct {
	ID              string    `gorm:"primaryKey;type:text" json:"id"`
	Email           string    `gorm:"uniqueIndex;not null" json:"email"`
	Password        *string   `json:"-"`
	Name            *string   `json:"name"`
	PictureURL      *string   `json:"pictureUrl"`
	Role            string    `gorm:"default:STUDENT;index" json:"role"`
	Department      *string   `json:"department"`
	RegNo           *string   `gorm:"uniqueIndex" json:"reg_no"`
	Section         *string   `json:"section"`
	Year            *int      `json:"year"`
	Settings        JSON      `gorm:"type:jsonb" json:"settings"`
	LeetcodeID      *string   `json:"leetcodeId"`
	LeetcodeStats   JSON      `gorm:"type:jsonb" json:"leetcodeStats"`
	PictureData     []byte    `json:"-"`
	PictureMimeType *string   `json:"-"`
	Points          int       `gorm:"default:0" json:"points"`
	CreatedAt       time.Time `json:"createdAt"`
	UpdatedAt       time.Time `json:"updatedAt"`
}

type Exam struct {
	ID                   string      `gorm:"primaryKey;type:text" json:"id"`
	Title                string      `gorm:"not null" json:"title"`
	Description          *string     `json:"description"`
	StartAt              time.Time   `json:"startAt"`
	EndAt                time.Time   `json:"endAt"`
	TimingMode           string      `gorm:"default:OVERALL_ONLY" json:"timingMode"`
	DurationMins         int         `json:"durationMins"`
	SectionLockPolicy    string      `gorm:"default:NONE" json:"sectionLockPolicy"`
	RandomizeQuestions   bool        `gorm:"default:false" json:"randomizeQuestions"`
	NegativeMarkPerWrong *float64    `gorm:"type:numeric(5,2)" json:"negativeMarkPerWrong"`
	Status               string      `gorm:"default:DRAFT;index" json:"status"`
	MaxAttempts          *int        `json:"maxAttempts"`
	AllowedLanguages     JSON        `gorm:"type:jsonb" json:"allowedLanguages"`
	MaxTabSwitches       *int        `json:"maxTabSwitches"`
	ReleaseResults       bool        `gorm:"default:true" json:"releaseResults"`
	EnableProctoring     bool        `gorm:"default:false" json:"enableProctoring"`
	Mode                 string      `gorm:"default:STANDARD" json:"mode"`
	DynamicQuestionCount *int        `gorm:"default:5" json:"dynamicQuestionCount"`
	GenerationPrompt     *string     `json:"generationPrompt"`
	DynamicTopics        StringArray `gorm:"type:text[]" json:"dynamicTopics"`
	CreatedAt            time.Time   `json:"createdAt"`
	UpdatedAt            time.Time   `json:"updatedAt"`
}

type ExamAssignment struct {
	ID               string    `gorm:"primaryKey;type:text" json:"id"`
	ExamID           string    `gorm:"index;not null" json:"examId"`
	CohortYear       *int      `json:"cohortYear"`
	CohortDepartment *string   `json:"cohortDepartment"`
	CohortSection    *string   `json:"cohortSection"`
	StudentIDs       JSON      `gorm:"type:jsonb" json:"studentIds"`
	AssignToAll      bool      `gorm:"default:false" json:"assignToAll"`
	CreatedAt        time.Time `json:"createdAt"`
}

type ExamSection struct {
	ID           string     `gorm:"primaryKey;type:text" json:"id"`
	ExamID       string     `gorm:"index;not null" json:"examId"`
	Title        string     `json:"title"`
	Order        int        `gorm:"index" json:"order"`
	Description  *string    `json:"description"`
	DurationMins *int       `json:"durationMins"`
	StartsAt     *time.Time `json:"startsAt"`
	EndsAt       *time.Time `json:"endsAt"`
	CreatedAt    time.Time  `json:"createdAt"`
	UpdatedAt    time.Time  `json:"updatedAt"`
}

type SectionQuestion struct {
	ID         string `gorm:"primaryKey;type:text" json:"id"`
	SectionID  string `gorm:"index;not null" json:"sectionId"`
	QuestionID string `gorm:"index;not null" json:"questionId"`
	Order      int    `json:"order"`
}

type Question struct {
	ID                 string     `gorm:"primaryKey;type:text" json:"id"`
	ExamID             *string    `gorm:"index" json:"examId"`
	Order              int        `json:"order"`
	Type               string     `gorm:"index" json:"type"`
	Points             float64    `gorm:"type:numeric(6,2)" json:"points"`
	Difficulty         string     `gorm:"default:MEDIUM" json:"difficulty"`
	Prompt             *string    `json:"prompt"`
	Options            JSON       `gorm:"type:jsonb" json:"options"`
	CorrectOptionIDs   JSON       `gorm:"type:jsonb" json:"correctOptionIds"`
	StarterCode        *string    `json:"starterCode"`
	Testcases          JSON       `gorm:"type:jsonb" json:"testcases"`
	LanguageHints      JSON       `gorm:"type:jsonb" json:"languageHints"`
	WordLimit          *int       `json:"wordLimit"`
	MediaAssetID       *string    `json:"mediaAssetId"`
	PassageAssetID     *string    `json:"passageAssetId"`
	MaxDurationSec     *int       `json:"maxDurationSec"`
	ClozeTemplate      *string    `json:"clozeTemplate"`
	Blanks             JSON       `gorm:"type:jsonb" json:"blanks"`
	ClozeConfig        JSON       `gorm:"type:jsonb" json:"clozeConfig"`
	Config             JSON       `gorm:"type:jsonb" json:"config"`
	RubricID           *string    `json:"rubricId"`
	Status             string     `gorm:"default:ACTIVE;index" json:"status"`
	InvalidationReason *string    `json:"invalidationReason"`
	InvalidatedAt      *time.Time `json:"invalidatedAt"`
	InvalidatedByID    *string    `json:"invalidatedById"`
	Language           *string    `json:"language"`
	CreatedAt          time.Time  `json:"createdAt"`
	UpdatedAt          time.Time  `json:"updatedAt"`
}

type Attempt struct {
	ID                     string     `gorm:"primaryKey;type:text" json:"id"`
	ExamID                 string     `gorm:"index;not null" json:"examId"`
	StudentID              string     `gorm:"index;not null" json:"studentId"`
	AttemptNo              int        `gorm:"default:1" json:"attemptNo"`
	StartedAt              time.Time  `json:"startedAt"`
	SubmittedAt            *time.Time `json:"submittedAt"`
	Status                 string     `gorm:"default:IN_PROGRESS" json:"status"`
	Score                  *float64   `gorm:"type:numeric(8,2)" json:"score"`
	MaxScore               *float64   `gorm:"type:numeric(8,2)" json:"maxScore"`
	TimeSpentSec           int        `gorm:"default:0" json:"timeSpentSec"`
	OrderMap               JSON       `gorm:"type:jsonb" json:"orderMap"`
	SubmissionReason       *string    `json:"submissionReason"`
	SubmissionType         string     `gorm:"default:NORMAL" json:"submissionType"`
	EyeTrackingViolations  int        `gorm:"default:0" json:"eyeTrackingViolations"`
	HeadTrackingViolations int        `gorm:"default:0" json:"headTrackingViolations"`
}

type ProctoringEvent struct {
	ID          string    `gorm:"primaryKey;type:text" json:"id"`
	AttemptID   string    `gorm:"index;not null" json:"attemptId"`
	EventType   string    `gorm:"index" json:"eventType"`
	Severity    string    `gorm:"default:warning" json:"severity"`
	Description *string   `json:"description"`
	Timestamp   time.Time `gorm:"index" json:"timestamp"`
	Metadata    JSON      `gorm:"type:jsonb" json:"metadata"`
}

type AttemptSection struct {
	ID           string     `gorm:"primaryKey;type:text" json:"id"`
	AttemptID    string     `gorm:"index;not null" json:"attemptId"`
	SectionID    string     `gorm:"index;not null" json:"sectionId"`
	Status       string     `gorm:"default:NOT_STARTED" json:"status"`
	StartedAt    *time.Time `json:"startedAt"`
	SubmittedAt  *time.Time `json:"submittedAt"`
	TimeSpentSec int        `gorm:"default:0" json:"timeSpentSec"`
	RemainingSec *int       `json:"remainingSec"`
	LockReason   *string    `json:"lockReason"`
}

type Response struct {
	ID               string    `gorm:"primaryKey;type:text" json:"id"`
	AttemptID        string    `gorm:"index;not null" json:"attemptId"`
	QuestionID       string    `gorm:"index;not null" json:"questionId"`
	Type             string    `gorm:"index" json:"type"`
	Answer           JSON      `gorm:"type:jsonb" json:"answer"`
	ChosenOptionIDs  JSON      `gorm:"type:jsonb" json:"chosenOptionIds"`
	Code             *string   `json:"code"`
	Language         *string   `json:"language"`
	TextAnswer       *string   `json:"textAnswer"`
	AudioAssetID     *string   `json:"audioAssetId"`
	GradingMode      *string   `json:"gradingMode"`
	Verdict          *string   `json:"verdict"`
	EarnedPoints     *float64  `gorm:"type:numeric(6,2)" json:"earnedPoints"`
	ManualAdjustment *float64  `gorm:"type:numeric(6,2)" json:"manualAdjustment"`
	Feedback         *string   `json:"feedback"`
	JudgeRunID       *string   `json:"judgeRunId"`
	CreatedAt        time.Time `json:"createdAt"`
	UpdatedAt        time.Time `json:"updatedAt"`
}

type Evaluation struct {
	ID         string    `gorm:"primaryKey;type:text" json:"id"`
	ResponseID string    `gorm:"index;not null" json:"responseId"`
	Kind       string    `gorm:"index" json:"kind"`
	AssessorID *string   `gorm:"index" json:"assessorId"`
	RubricID   *string   `json:"rubricId"`
	Score      *float64  `gorm:"type:numeric(6,2)" json:"score"`
	Breakdown  JSON      `gorm:"type:jsonb" json:"breakdown"`
	Complexity JSON      `gorm:"type:jsonb" json:"complexity"`
	Comments   *string   `json:"comments"`
	IsFinal    bool      `gorm:"default:false" json:"isFinal"`
	CreatedAt  time.Time `json:"createdAt"`
}

type Rubric struct {
	ID        string    `gorm:"primaryKey;type:text" json:"id"`
	Name      string    `json:"name"`
	Criteria  JSON      `gorm:"type:jsonb" json:"criteria"`
	CreatedBy *string   `json:"createdBy"`
	CreatedAt time.Time `json:"createdAt"`
}

type Asset struct {
	ID          string    `gorm:"primaryKey;type:text" json:"id"`
	Kind        string    `gorm:"index" json:"kind"`
	URL         string    `json:"url"`
	DurationSec *int      `json:"durationSec"`
	Meta        JSON      `gorm:"type:jsonb" json:"meta"`
	CreatedAt   time.Time `json:"createdAt"`
}

type ResponseArtifact struct {
	ID         string    `gorm:"primaryKey;type:text" json:"id"`
	ResponseID string    `gorm:"index;not null" json:"responseId"`
	AssetID    string    `gorm:"index;not null" json:"assetId"`
	CreatedAt  time.Time `json:"createdAt"`
}

type GradingJob struct {
	ID         string    `gorm:"primaryKey;type:text" json:"id"`
	ResponseID string    `gorm:"index;not null" json:"responseId"`
	Provider   string    `json:"provider"`
	Status     string    `gorm:"default:QUEUED;index" json:"status"`
	Payload    JSON      `gorm:"type:jsonb" json:"payload"`
	Result     JSON      `gorm:"type:jsonb" json:"result"`
	CreatedAt  time.Time `json:"createdAt"`
	UpdatedAt  time.Time `json:"updatedAt"`
}

type RefreshToken struct {
	ID        string    `gorm:"primaryKey;type:text" json:"id"`
	UserID    string    `gorm:"index;not null" json:"userId"`
	TokenHash string    `gorm:"uniqueIndex;not null" json:"-"`
	TokenID   string    `gorm:"uniqueIndex;not null" json:"tokenId"`
	ExpiresAt time.Time `json:"expiresAt"`
	CreatedAt time.Time `json:"createdAt"`
}

type ExamTemplate struct {
	ID          string    `gorm:"primaryKey;type:text" json:"id"`
	Title       string    `json:"title"`
	Description *string   `json:"description"`
	Structure   JSON      `gorm:"type:jsonb" json:"structure"`
	IsPublic    bool      `gorm:"default:false;index" json:"isPublic"`
	CreatedBy   string    `gorm:"index;not null" json:"createdBy"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

type QuestionReport struct {
	ID          string    `gorm:"primaryKey;type:text" json:"id"`
	QuestionID  string    `gorm:"index;not null" json:"questionId"`
	StudentID   string    `gorm:"index;not null" json:"studentId"`
	ExamID      string    `gorm:"index;not null" json:"examId"`
	Description *string   `json:"description"`
	Status      string    `gorm:"default:OPEN;index" json:"status"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

type RedeemItem struct {
	ID          string    `gorm:"primaryKey;type:text" json:"id"`
	Name        string    `json:"name"`
	Description *string   `json:"description"`
	PointsCost  int       `json:"pointsCost"`
	IsActive    bool      `gorm:"default:true;index" json:"isActive"`
	ItemType    string    `gorm:"index" json:"itemType"`
	Metadata    JSON      `gorm:"type:jsonb" json:"metadata"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

type RedeemOrder struct {
	ID              string     `gorm:"primaryKey;type:text" json:"id"`
	UserID          string     `gorm:"index;not null" json:"userId"`
	ItemID          string     `gorm:"index;not null" json:"itemId"`
	PointsCost      int        `json:"pointsCost"`
	Status          string     `gorm:"default:PENDING;index" json:"status"`
	AdminNotes      *string    `json:"adminNotes"`
	RejectionReason *string    `json:"rejectionReason"`
	ReportURL       *string    `json:"reportUrl"`
	ProcessedByID   *string    `json:"processedById"`
	ProcessedAt     *time.Time `json:"processedAt"`
	LeaveDate       *time.Time `json:"leaveDate"`
	Message         *string    `json:"message"`
	CreatedAt       time.Time  `json:"createdAt"`
	UpdatedAt       time.Time  `json:"updatedAt"`
}

type PointsHistory struct {
	ID          string    `gorm:"primaryKey;type:text" json:"id"`
	UserID      string    `gorm:"index;not null" json:"userId"`
	Points      int       `json:"points"`
	Balance     int       `json:"balance"`
	Type        string    `gorm:"index" json:"type"`
	Description *string   `json:"description"`
	RelatedID   *string   `json:"relatedId"`
	RelatedType *string   `json:"relatedType"`
	CreatedAt   time.Time `json:"createdAt"`
}

type Notification struct {
	ID        string    `gorm:"primaryKey;type:text" json:"id"`
	UserID    string    `gorm:"index;not null" json:"userId"`
	Title     string    `json:"title"`
	Message   string    `json:"message"`
	Type      string    `json:"type"`
	IsRead    bool      `gorm:"default:false;index" json:"isRead"`
	Link      *string   `json:"link"`
	Metadata  JSON      `gorm:"type:jsonb" json:"metadata"`
	CreatedAt time.Time `json:"createdAt"`
}

type QuestionPool struct {
	ID         string    `gorm:"primaryKey;type:text" json:"id"`
	Topic      string    `gorm:"index" json:"topic"`
	Difficulty string    `json:"difficulty"`
	Data       JSON      `gorm:"type:jsonb" json:"data"`
	IsUsed     bool      `gorm:"default:false;index" json:"isUsed"`
	ExamID     *string   `gorm:"index" json:"examId"`
	CreatedAt  time.Time `json:"createdAt"`
}

type DynamicExamSession struct {
	ID                string    `gorm:"primaryKey;type:text" json:"id"`
	StudentID         string    `gorm:"index;not null" json:"studentId"`
	ExamID            string    `gorm:"index;not null" json:"examId"`
	CurrentDifficulty string    `gorm:"default:MEDIUM" json:"currentDifficulty"`
	QuestionsAnswered int       `gorm:"default:0" json:"questionsAnswered"`
	History           JSON      `gorm:"type:jsonb" json:"history"`
	CreatedAt         time.Time `json:"createdAt"`
	UpdatedAt         time.Time `json:"updatedAt"`
}

// AllModels is the AutoMigrate order.
func AllModels() []any {
	return []any{
		&User{}, &RefreshToken{},
		&Exam{}, &ExamAssignment{}, &ExamSection{}, &SectionQuestion{}, &Question{},
		&Attempt{}, &AttemptSection{}, &Response{}, &ProctoringEvent{},
		&Evaluation{}, &Rubric{}, &Asset{}, &ResponseArtifact{}, &GradingJob{},
		&ExamTemplate{}, &QuestionReport{}, &RedeemItem{}, &RedeemOrder{},
		&PointsHistory{}, &Notification{}, &QuestionPool{}, &DynamicExamSession{},
	}
}
