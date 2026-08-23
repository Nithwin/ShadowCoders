package attempts

import (
	"backend/pkg/middleware"
	"encoding/json"
	"net/http"
	"reflect"
	"sort"
	"time"

	"gorm.io/gorm"
)

// Handler holds the database instance for student attempt operations.
type Handler struct {
	DB *gorm.DB
}

// StartAttempt initiates a new exam attempt or returns an existing IN_PROGRESS attempt so the student can resume.
// It verifies exam availability and enforces maximum attempt rules before creating the record.
func (h *Handler) StartAttempt(w http.ResponseWriter, r *http.Request) {
	// Step 1: Extract authenticated Student User ID from request context
	userID, ok := r.Context().Value(middleware.UserIDKey).(string)
	if !ok {
		http.Error(w, `{"error":"Unauthorized"}`, http.StatusUnauthorized)
		return
	}

	// Step 2: Extract exam ID from path parameters or fallback to JSON body payload
	examID := r.PathValue("id")
	if examID == "" {
		var payload struct {
			ExamID string `json:"examId"`
		}
		_ = json.NewDecoder(r.Body).Decode(&payload)
		examID = payload.ExamID
	}

	if examID == "" {
		http.Error(w, `{"error":"Exam ID is required"}`, http.StatusBadRequest)
		return
	}

	// Step 3: Check if the target exam exists in PostgreSQL database
	var exam struct {
		ID          string
		MaxAttempts *int
		Status      string
	}
	if err := h.DB.Table("exams").Select("id, max_attempts, status").Where("id = ?", examID).First(&exam).Error; err != nil {
		http.Error(w, `{"error":"Exam not found"}`, http.StatusNotFound)
		return
	}

	// Step 4: Check if there is an existing IN_PROGRESS attempt (resumable session)
	var activeAttempt Attempt
	err := h.DB.Where("exam_id = ? AND student_id = ? AND status = ?", examID, userID, "IN_PROGRESS").
		First(&activeAttempt).Error
	if err == nil {
		// Active attempt found — return it immediately so student can resume
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(activeAttempt)
		return
	}

	// Step 5: Enforce maximum attempt limit set by the exam creator
	var count int64
	h.DB.Model(&Attempt{}).Where("exam_id = ? AND student_id = ?", examID, userID).Count(&count)
	if exam.MaxAttempts != nil && int(count) >= *exam.MaxAttempts {
		http.Error(w, `{"error":"Maximum attempt limit reached"}`, http.StatusBadRequest)
		return
	}

	// Step 6: Create new Attempt record with status IN_PROGRESS
	newAttempt := Attempt{
		ExamID:       examID,
		StudentID:    userID,
		AttemptNo:    int(count) + 1,
		StartedAt:    time.Now(),
		Status:       "IN_PROGRESS",
		TimeSpentSec: 0,
	}

	if err := h.DB.Create(&newAttempt).Error; err != nil {
		http.Error(w, `{"error":"Failed to start exam attempt"}`, http.StatusInternalServerError)
		return
	}

	// Step 7: Return HTTP 201 Created with new Attempt JSON
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(newAttempt)
}

// GetAttemptByID retrieves an attempt by ID, preloading exam questions and previous student responses.
// Access is restricted to the attempt owner (Student) or privileged users (Admin/Staff).
func (h *Handler) GetAttemptByID(w http.ResponseWriter, r *http.Request) {
	// Step 1: Extract attempt ID from URL path and current user ID/role from context
	attemptID := r.PathValue("id")
	userID, _ := r.Context().Value(middleware.UserIDKey).(string)

	// Step 2: Fetch attempt record with preloaded relationships (Exam, Questions, Student, Responses)
	var attempt Attempt
	if err := h.DB.Preload("Exam.Questions").Preload("Student").Preload("Responses").
		First(&attempt, "id = ?", attemptID).Error; err != nil {
		http.Error(w, `{"error":"Attempt not found"}`, http.StatusNotFound)
		return
	}

	// Step 3: Enforce ownership check (only attempt student or Admin/Staff can access)
	role, _ := r.Context().Value(middleware.RoleKey).(string)
	if attempt.StudentID != userID && role != "ADMIN" && role != "STAFF" {
		http.Error(w, `{"error":"Forbidden"}`, http.StatusForbidden)
		return
	}

	// Step 4: Return attempt JSON response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(attempt)
}

// ListStudentAttempts retrieves all past attempts created by the requesting student.
func (h *Handler) ListStudentAttempts(w http.ResponseWriter, r *http.Request) {
	// Step 1: Extract authenticated Student User ID from context
	userID, ok := r.Context().Value(middleware.UserIDKey).(string)
	if !ok {
		http.Error(w, `{"error":"Unauthorized"}`, http.StatusUnauthorized)
		return
	}

	// Step 2: Query all attempts belonging to student ordered by start time
	var attemptsList []Attempt
	if err := h.DB.Preload("Exam").Where("student_id = ?", userID).
		Order("started_at DESC").Find(&attemptsList).Error; err != nil {
		http.Error(w, `{"error":"Failed to list attempts"}`, http.StatusInternalServerError)
		return
	}

	// Step 3: Send JSON array response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(attemptsList)
}

// SaveResponses handles real-time saving/updating of student answer responses during an ongoing attempt.
func (h *Handler) SaveResponses(w http.ResponseWriter, r *http.Request) {
	// Step 1: Extract attempt ID from URL path and authenticated user ID from context
	attemptID := r.PathValue("id")
	userID, _ := r.Context().Value(middleware.UserIDKey).(string)

	// Step 2: Fetch attempt record and verify active status
	var attempt Attempt
	if err := h.DB.First(&attempt, "id = ?", attemptID).Error; err != nil {
		http.Error(w, `{"error":"Attempt not found"}`, http.StatusNotFound)
		return
	}

	// Step 3: Enforce ownership security check
	if attempt.StudentID != userID {
		http.Error(w, `{"error":"Forbidden"}`, http.StatusForbidden)
		return
	}

	// Step 4: Reject edits if attempt is already SUBMITTED
	if attempt.Status == "SUBMITTED" {
		http.Error(w, `{"error":"Attempt has already been submitted"}`, http.StatusBadRequest)
		return
	}

	// Step 5: Decode JSON request payload containing answer responses
	var req SaveResponsesRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid payload"}`, http.StatusBadRequest)
		return
	}

	// Step 6: Upsert (insert or update) each response record in database
	for _, item := range req.Responses {
		chosenJson, _ := json.Marshal(item.ChosenOptionIds)
		chosenStr := string(chosenJson)

		var resp Response
		err := h.DB.Where("attempt_id = ? AND question_id = ?", attemptID, item.QuestionID).First(&resp).Error
		if err != nil {
			// Record does not exist — Create new Response
			resp = Response{
				AttemptID:       attemptID,
				QuestionID:      item.QuestionID,
				Type:            item.Type,
				ChosenOptionIds: &chosenStr,
				Code:            item.Code,
				Language:        item.Language,
				TextAnswer:      item.TextAnswer,
			}
			h.DB.Create(&resp)
		} else {
			// Record exists — Update existing Response
			resp.ChosenOptionIds = &chosenStr
			resp.Code = item.Code
			resp.Language = item.Language
			resp.TextAnswer = item.TextAnswer
			h.DB.Save(&resp)
		}
	}

	// Step 7: Return success status response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]bool{"success": true})
}

// SubmitAttempt finalizes an exam submission, locks the attempt, auto-grades MCQ questions,
// calculates final scores, and sets status to SUBMITTED.
func (h *Handler) SubmitAttempt(w http.ResponseWriter, r *http.Request) {
	// Step 1: Extract attempt ID from URL path and user ID from context
	attemptID := r.PathValue("id")
	userID, _ := r.Context().Value(middleware.UserIDKey).(string)

	// Step 2: Retrieve attempt with preloaded exam questions
	var attempt Attempt
	if err := h.DB.Preload("Exam.Questions").First(&attempt, "id = ?", attemptID).Error; err != nil {
		http.Error(w, `{"error":"Attempt not found"}`, http.StatusNotFound)
		return
	}

	// Step 3: Enforce attempt ownership security check
	if attempt.StudentID != userID {
		http.Error(w, `{"error":"Forbidden"}`, http.StatusForbidden)
		return
	}

	// Step 4: Idempotent handling: if already submitted, return current attempt state
	if attempt.Status == "SUBMITTED" {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(attempt)
		return
	}

	// Step 5: Read submission reason if provided in payload
	var req SubmitAttemptRequest
	_ = json.NewDecoder(r.Body).Decode(&req)

	// Step 6: Fetch all saved student responses for this attempt
	var responses []Response
	h.DB.Where("attempt_id = ?", attemptID).Find(&responses)

	responseMap := make(map[string]Response)
	for _, res := range responses {
		responseMap[res.QuestionID] = res
	}

	var totalScore float64 = 0
	var maxScore float64 = 0

	// Step 7: Auto-grade Multiple Choice (MCQ) questions
	for _, q := range attempt.Exam.Questions {
		maxScore += q.Points

		res, exists := responseMap[q.ID]
		if !exists {
			continue
		}

		if q.Type == "MCQ" && q.CorrectOptionIds != nil && res.ChosenOptionIds != nil {
			var correctArr []string
			var chosenArr []string
			_ = json.Unmarshal([]byte(*q.CorrectOptionIds), &correctArr)
			_ = json.Unmarshal([]byte(*res.ChosenOptionIds), &chosenArr)

			// Sort slices to allow order-agnostic comparison
			sort.Strings(correctArr)
			sort.Strings(chosenArr)

			if reflect.DeepEqual(correctArr, chosenArr) {
				// Answer is correct — award full points
				earned := q.Points
				res.EarnedPoints = &earned
				verdict := "ACCEPTED"
				res.Verdict = &verdict
				totalScore += earned
			} else {
				// Answer is incorrect — apply negative marking if configured
				var earned float64 = 0
				if attempt.Exam.NegativeMarkPerWrong != nil {
					earned = -(*attempt.Exam.NegativeMarkPerWrong)
				}
				res.EarnedPoints = &earned
				verdict := "WRONG_ANSWER"
				res.Verdict = &verdict
				totalScore += earned
			}
			h.DB.Save(&res)
		}
	}

	// Step 8: Floor total score at 0 to prevent negative total exam scores
	if totalScore < 0 {
		totalScore = 0
	}

	// Step 9: Update attempt record status to SUBMITTED and record timestamp
	now := time.Now()
	attempt.Status = "SUBMITTED"
	attempt.SubmittedAt = &now
	attempt.Score = &totalScore
	attempt.MaxScore = &maxScore
	if req.Reason != "" {
		attempt.SubmissionReason = &req.Reason
	}

	// Step 10: Save finalized attempt to database and return response
	h.DB.Save(&attempt)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(attempt)
}

// ListAllAdminAttempts retrieves all student attempts for admin overview.
func (h *Handler) ListAllAdminAttempts(w http.ResponseWriter, r *http.Request) {
	var attemptsList []Attempt
	if err := h.DB.Preload("Exam").Preload("Student").Order("created_at DESC").Find(&attemptsList).Error; err != nil {
		http.Error(w, `{"error":"Failed to list attempts"}`, http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(attemptsList)
}
