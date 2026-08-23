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

type Handler struct {
	DB *gorm.DB
}

// StartAttempt handles POST /api/v1/student/exams/:id/start and POST /api/v1/student/attempts/start
func (h *Handler) StartAttempt(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(string)
	if !ok {
		http.Error(w, `{"error":"Unauthorized"}`, http.StatusUnauthorized)
		return
	}

	examID := r.PathValue("id")
	if examID == "" {
		// Parse from body if sent as JSON payload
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

	// 1. Check if exam exists
	var exam struct {
		ID          string
		MaxAttempts *int
		Status      string
	}
	if err := h.DB.Table("exams").Select("id, max_attempts, status").Where("id = ?", examID).First(&exam).Error; err != nil {
		http.Error(w, `{"error":"Exam not found"}`, http.StatusNotFound)
		return
	}

	// 2. Check for existing IN_PROGRESS attempt
	var activeAttempt Attempt
	err := h.DB.Where("exam_id = ? AND student_id = ? AND status = ?", examID, userID, "IN_PROGRESS").
		First(&activeAttempt).Error
	if err == nil {
		// Return active attempt so student can resume
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(activeAttempt)
		return
	}

	// 3. Check max attempt limit
	var count int64
	h.DB.Model(&Attempt{}).Where("exam_id = ? AND student_id = ?", examID, userID).Count(&count)
	if exam.MaxAttempts != nil && int(count) >= *exam.MaxAttempts {
		http.Error(w, `{"error":"Maximum attempt limit reached"}`, http.StatusBadRequest)
		return
	}

	// 4. Create new Attempt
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

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(newAttempt)
}

// GetAttemptByID handles GET /api/v1/student/attempts/:id
func (h *Handler) GetAttemptByID(w http.ResponseWriter, r *http.Request) {
	attemptID := r.PathValue("id")
	userID, _ := r.Context().Value(middleware.UserIDKey).(string)

	var attempt Attempt
	if err := h.DB.Preload("Exam.Questions").Preload("Student").Preload("Responses").
		First(&attempt, "id = ?", attemptID).Error; err != nil {
		http.Error(w, `{"error":"Attempt not found"}`, http.StatusNotFound)
		return
	}

	// Security check: ensure student owns this attempt (or is Admin/Staff)
	role, _ := r.Context().Value(middleware.RoleKey).(string)
	if attempt.StudentID != userID && role != "ADMIN" && role != "STAFF" {
		http.Error(w, `{"error":"Forbidden"}`, http.StatusForbidden)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(attempt)
}

// ListStudentAttempts handles GET /api/v1/student/attempts
func (h *Handler) ListStudentAttempts(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(string)
	if !ok {
		http.Error(w, `{"error":"Unauthorized"}`, http.StatusUnauthorized)
		return
	}

	var attemptsList []Attempt
	if err := h.DB.Preload("Exam").Where("student_id = ?", userID).
		Order("started_at DESC").Find(&attemptsList).Error; err != nil {
		http.Error(w, `{"error":"Failed to list attempts"}`, http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(attemptsList)
}

// SaveResponses handles POST /api/v1/student/attempts/:id/responses
func (h *Handler) SaveResponses(w http.ResponseWriter, r *http.Request) {
	attemptID := r.PathValue("id")
	userID, _ := r.Context().Value(middleware.UserIDKey).(string)

	var attempt Attempt
	if err := h.DB.First(&attempt, "id = ?", attemptID).Error; err != nil {
		http.Error(w, `{"error":"Attempt not found"}`, http.StatusNotFound)
		return
	}

	if attempt.StudentID != userID {
		http.Error(w, `{"error":"Forbidden"}`, http.StatusForbidden)
		return
	}

	if attempt.Status == "SUBMITTED" {
		http.Error(w, `{"error":"Attempt has already been submitted"}`, http.StatusBadRequest)
		return
	}

	var req SaveResponsesRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid payload"}`, http.StatusBadRequest)
		return
	}

	// Upsert responses
	for _, item := range req.Responses {
		chosenJson, _ := json.Marshal(item.ChosenOptionIds)
		chosenStr := string(chosenJson)

		var resp Response
		err := h.DB.Where("attempt_id = ? AND question_id = ?", attemptID, item.QuestionID).First(&resp).Error
		if err != nil {
			// Create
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
			// Update
			resp.ChosenOptionIds = &chosenStr
			resp.Code = item.Code
			resp.Language = item.Language
			resp.TextAnswer = item.TextAnswer
			h.DB.Save(&resp)
		}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]bool{"success": true})
}

// SubmitAttempt handles POST /api/v1/student/attempts/:id/submit
func (h *Handler) SubmitAttempt(w http.ResponseWriter, r *http.Request) {
	attemptID := r.PathValue("id")
	userID, _ := r.Context().Value(middleware.UserIDKey).(string)

	var attempt Attempt
	if err := h.DB.Preload("Exam.Questions").First(&attempt, "id = ?", attemptID).Error; err != nil {
		http.Error(w, `{"error":"Attempt not found"}`, http.StatusNotFound)
		return
	}

	if attempt.StudentID != userID {
		http.Error(w, `{"error":"Forbidden"}`, http.StatusForbidden)
		return
	}

	if attempt.Status == "SUBMITTED" {
		// Return already submitted attempt
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(attempt)
		return
	}

	var req SubmitAttemptRequest
	_ = json.NewDecoder(r.Body).Decode(&req)

	// Fetch all responses for this attempt
	var responses []Response
	h.DB.Where("attempt_id = ?", attemptID).Find(&responses)

	responseMap := make(map[string]Response)
	for _, res := range responses {
		responseMap[res.QuestionID] = res
	}

	var totalScore float64 = 0
	var maxScore float64 = 0

	// Auto-grade MCQ questions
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

			sort.Strings(correctArr)
			sort.Strings(chosenArr)

			if reflect.DeepEqual(correctArr, chosenArr) {
				earned := q.Points
				res.EarnedPoints = &earned
				verdict := "ACCEPTED"
				res.Verdict = &verdict
				totalScore += earned
			} else {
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

	if totalScore < 0 {
		totalScore = 0
	}

	now := time.Now()
	attempt.Status = "SUBMITTED"
	attempt.SubmittedAt = &now
	attempt.Score = &totalScore
	attempt.MaxScore = &maxScore
	if req.Reason != "" {
		attempt.SubmissionReason = &req.Reason
	}

	h.DB.Save(&attempt)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(attempt)
}
