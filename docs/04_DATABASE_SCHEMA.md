# 04 — Database Schema Design (PostgreSQL + GORM)

> All tables in PostgreSQL. GORM models with proper indexing.
> Multi-tenancy ready: `org_id` field on primary tables (for future SaaS expansion).

---

## 📊 Entity Relationship Overview

```
Organization (future multi-tenant)
     │
     ├── User (STUDENT / STAFF / ADMIN)
     │     ├── Attempt ─────────────────────────────┐
     │     │     ├── AttemptSection                  │
     │     │     ├── Response ──── Evaluation        │
     │     │     └── ProctoringEvent                 │
     │     ├── PointsHistory                         │
     │     ├── Notification                          │
     │     └── RedeemOrder                           │
     │                                               │
     └── Exam ──────────────────────────────────────┘
           ├── ExamAssignment (cohort targeting)
           ├── ExamSection
           │     └── SectionQuestion ──── Question
           └── Question
                 └── Response (student answers)
```

---

## 🗄️ Complete GORM Model Definitions (Go)

### Organization (Future Multi-Tenant)
```go
type Organization struct {
    ID        string    `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
    Name      string    `gorm:"not null"`
    Slug      string    `gorm:"uniqueIndex;not null"` // e.g., "srmvec", "kec"
    Plan      string    `gorm:"default:'free'"`        // free, starter, pro, enterprise
    CreatedAt time.Time
    UpdatedAt time.Time
}
```

### User
```go
type User struct {
    ID             string    `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
    Email          string    `gorm:"uniqueIndex;not null"`
    Password       string    `gorm:"not null"` // bcrypt hash
    Name           string
    PictureURL     string
    Role           string    `gorm:"default:'STUDENT'"` // STUDENT, STAFF, ADMIN
    Department     string
    RegNo          string    `gorm:"uniqueIndex"` // Registration number
    Section        string
    Year           int
    Points         int       `gorm:"default:0"`
    LeetcodeID     string
    LeetcodeStats  datatypes.JSON
    CreatedAt      time.Time
    UpdatedAt      time.Time
}
```

### Exam
```go
type Exam struct {
    ID                  string         `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
    Title               string         `gorm:"not null"`
    Description         string
    StartAt             time.Time      `gorm:"index"`
    EndAt               time.Time      `gorm:"index"`
    TimingMode          string         `gorm:"default:'OVERALL_ONLY'"` // OVERALL_ONLY, PER_SECTION_ONLY, BOTH
    DurationMins        int
    SectionLockPolicy   string         `gorm:"default:'NONE'"` // NONE, LOCK_ON_COMPLETE, LINEAR_NO_BACKTRACK
    RandomizeQuestions  bool           `gorm:"default:false"`
    NegativeMarkPerWrong *float64
    Status              string         `gorm:"default:'DRAFT';index"` // DRAFT, PUBLISHED, CLOSED
    MaxAttempts         *int
    AllowedLanguages    datatypes.JSON // ["python", "cpp", "java"]
    MaxTabSwitches      *int
    ReleaseResults      bool           `gorm:"default:true"`
    EnableProctoring    bool           `gorm:"default:false"`
    CreatedAt           time.Time
    UpdatedAt           time.Time
    // Relations
    Sections            []ExamSection
    Assignments         []ExamAssignment
    Questions           []Question
}
```

### ExamAssignment
```go
type ExamAssignment struct {
    ID               string         `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
    ExamID           string         `gorm:"index;not null"`
    CohortYear       *int
    CohortDepartment string
    CohortSection    string
    StudentIDs       datatypes.JSON // specific student IDs if not cohort-based
    AssignToAll      bool           `gorm:"default:false"`
    Exam             Exam           `gorm:"foreignKey:ExamID"`
}
```

### ExamSection
```go
type ExamSection struct {
    ID           string    `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
    ExamID       string    `gorm:"index;not null"`
    Title        string    `gorm:"not null"`
    Order        int       `gorm:"index"`
    Description  string
    DurationMins *int
    StartsAt     *time.Time
    EndsAt       *time.Time
    CreatedAt    time.Time
    UpdatedAt    time.Time
    Exam         Exam      `gorm:"foreignKey:ExamID"`
    Questions    []SectionQuestion
}
```

### Question
```go
type Question struct {
    ID               string         `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
    ExamID           *string        `gorm:"index"`
    Type             string         `gorm:"index"` // MCQ, CODING, ESSAY, FILL, SQL
    Points           float64
    Difficulty       string         `gorm:"default:'MEDIUM'"` // EASY, MEDIUM, HARD
    Prompt           string
    Options          datatypes.JSON // MCQ options: [{id, text}]
    CorrectOptionIDs datatypes.JSON // MCQ correct option ids
    StarterCode      string         // CODING: boilerplate code shown to student
    TestCases        datatypes.JSON // CODING: [{input, expected, isHidden}]
    WordLimit        *int           // ESSAY: max word count
    Status           string         `gorm:"default:'ACTIVE'"` // ACTIVE, INVALIDATED
    CreatedAt        time.Time
    UpdatedAt        time.Time
}
```

### Attempt
```go
type Attempt struct {
    ID                    string         `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
    ExamID                string         `gorm:"index;not null"`
    StudentID             string         `gorm:"index;not null"`
    AttemptNo             int            `gorm:"default:1"`
    StartedAt             time.Time      `gorm:"index"`
    SubmittedAt           *time.Time
    Status                string         `gorm:"default:'IN_PROGRESS'"` // IN_PROGRESS, SUBMITTED
    Score                 *float64       `gorm:"index"`
    MaxScore              *float64
    TimeSpentSec          int            `gorm:"default:0"`
    SubmissionType        string         `gorm:"default:'NORMAL'"` // NORMAL, AUTO
    EyeTrackingViolations int            `gorm:"default:0"`
    HeadTrackingViolations int           `gorm:"default:0"`
    // Composite unique: one attempt per student per attempt number
    Exam    Exam    `gorm:"foreignKey:ExamID"`
    Student User    `gorm:"foreignKey:StudentID"`
}
```

### Response (student answer)
```go
type Response struct {
    ID              string         `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
    AttemptID       string         `gorm:"index;not null"`
    QuestionID      string         `gorm:"index;not null"`
    Type            string         // MCQ, CODING, ESSAY
    ChosenOptionIDs datatypes.JSON // MCQ
    Code            string         // CODING
    Language        string         // CODING
    TextAnswer      string         // ESSAY
    Verdict         string         // ACCEPTED, WRONG_ANSWER, TLE, RE, CE
    EarnedPoints    *float64
    Feedback        string
    CreatedAt       time.Time
    UpdatedAt       time.Time
}
```

### ProctoringEvent
```go
type ProctoringEvent struct {
    ID          string    `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
    AttemptID   string    `gorm:"index;not null"`
    EventType   string    `gorm:"index"` // EYE_TRACKING_VIOLATION, TAB_SWITCH, FACE_NOT_DETECTED
    Severity    string    `gorm:"default:'warning'"` // warning, critical
    Description string
    Timestamp   time.Time `gorm:"index"`
    Metadata    datatypes.JSON
}
```

---

## 📋 Enums Reference

| Enum Name | Values |
|---|---|
| **Role** | `STUDENT`, `STAFF`, `ADMIN` |
| **ExamStatus** | `DRAFT`, `PUBLISHED`, `CLOSED` |
| **QType** | `MCQ`, `CODING`, `ESSAY`, `FILL`, `SQL` |
| **Difficulty** | `EASY`, `MEDIUM`, `HARD` |
| **AttemptStatus** | `IN_PROGRESS`, `SUBMITTED` |
| **SubmissionType** | `NORMAL`, `AUTO` |
| **TimingMode** | `OVERALL_ONLY`, `PER_SECTION_ONLY`, `BOTH` |
| **SectionLockPolicy** | `NONE`, `LOCK_ON_COMPLETE`, `LINEAR_NO_BACKTRACK` |
| **Verdict** | `ACCEPTED`, `WRONG_ANSWER`, `TIME_LIMIT_EXCEEDED`, `RUNTIME_ERROR`, `COMPILATION_ERROR` |

---

## 🗃️ Migration Strategy

Use `golang-migrate` with raw SQL files:

```
db/migrations/
├── 000001_init_schema.up.sql       ← Create all tables
├── 000001_init_schema.down.sql     ← Drop all tables
├── 000002_add_org_id.up.sql        ← Add multi-tenancy org_id (future)
└── 000002_add_org_id.down.sql
```

Run migrations:
```bash
migrate -path db/migrations -database "postgresql://..." up
```
