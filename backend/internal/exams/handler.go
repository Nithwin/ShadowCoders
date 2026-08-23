package exams

import (
	"backend/pkg/middleware"
	"encoding/json"
	"math"
	"net/http"
	"strconv"
	"time"

	"gorm.io/gorm"
)

type Handler struct {
	DB *gorm.DB
}

// GetStudentExams handles GET /api/v1/student/exams
func (h *Handler) GetStudentExams(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(string)
	if !ok {
		http.Error(w, `{"error":"Unauthorized"}`, http.StatusUnauthorized)
		return
	}

	query := r.URL.Query()
	page, _ := strconv.Atoi(query.Get("page"))
	if page < 1 {
		page = 1
	}
	pageSize, _ := strconv.Atoi(query.Get("pageSize"))
	if pageSize < 1 {
		pageSize = 10
	}
	filter := query.Get("filter")
	searchQ := query.Get("q")

	dbQuery := h.DB.Model(&Exam{}).Where("status = ?", "PUBLISHED")

	now := time.Now()
	if filter == "UPCOMING" {
		dbQuery = dbQuery.Where("start_at > ?", now)
	} else if filter == "LIVE" {
		dbQuery = dbQuery.Where("start_at <= ? AND end_at >= ?", now, now)
	} else if filter == "COMPLETED" {
		dbQuery = dbQuery.Where("end_at < ?", now)
	}

	if searchQ != "" {
		dbQuery = dbQuery.Where("title ILIKE ?", "%"+searchQ+"%")
	}

	var totalCount int64
	dbQuery.Count(&totalCount)

	offset := (page - 1) * pageSize
	var rawExams []Exam
	if err := dbQuery.Offset(offset).Limit(pageSize).Order("start_at DESC").Find(&rawExams).Error; err != nil {
		http.Error(w, `{"error":"Failed to fetch exams"}`, http.StatusInternalServerError)
		return
	}

	var result []StudentExamResponse
	for _, e := range rawExams {
		resp := StudentExamResponse{
			ID:               e.ID,
			Title:            e.Title,
			Description:      e.Description,
			StartAt:          e.StartAt,
			EndAt:            e.EndAt,
			DurationMins:     e.DurationMins,
			Status:           e.Status,
			MaxAttempts:      e.MaxAttempts,
			EnableProctoring: e.EnableProctoring,
		}

		type AttemptRecord struct {
			ID          string
			Status      string
			Score       *float64
			MaxScore    *float64
			SubmittedAt *time.Time
		}
		var attempts []AttemptRecord
		h.DB.Table("attempts").
			Select("id, status, score, max_score, submitted_at").
			Where("exam_id = ? AND student_id = ?", e.ID, userID).
			Order("created_at DESC").
			Find(&attempts)

		resp.AttemptCount = len(attempts)
		if len(attempts) > 0 {
			resp.HasAttempt = true
			resp.AttemptID = &attempts[0].ID
			resp.AttemptStatus = &attempts[0].Status
			resp.LatestScore = attempts[0].Score
			resp.LatestMaxScore = attempts[0].MaxScore
		}

		result = append(result, resp)
	}

	totalPages := int(math.Ceil(float64(totalCount) / float64(pageSize)))

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(StudentExamsListResponse{
		Data: result,
		Meta: ApiMeta{
			Page:       page,
			PageSize:   pageSize,
			TotalCount: totalCount,
			TotalPages: totalPages,
		},
	})
}

// GetStudentExamByID handles GET /api/v1/student/exams/:id
func (h *Handler) GetStudentExamByID(w http.ResponseWriter, r *http.Request) {
	examID := r.PathValue("id")
	userID, _ := r.Context().Value(middleware.UserIDKey).(string)

	var exam Exam
	if err := h.DB.Preload("Questions").First(&exam, "id = ?", examID).Error; err != nil {
		http.Error(w, `{"error":"Exam not found"}`, http.StatusNotFound)
		return
	}

	type AttemptRecord struct {
		ID     string
		Status string
	}
	var lastAttempt AttemptRecord
	h.DB.Table("attempts").
		Select("id, status").
		Where("exam_id = ? AND student_id = ?", exam.ID, userID).
		Order("created_at DESC").
		First(&lastAttempt)

	resp := map[string]any{
		"id":               exam.ID,
		"title":            exam.Title,
		"description":      exam.Description,
		"startAt":          exam.StartAt,
		"endAt":            exam.EndAt,
		"durationMins":     exam.DurationMins,
		"status":           exam.Status,
		"maxAttempts":      exam.MaxAttempts,
		"enableProctoring": exam.EnableProctoring,
		"questions":        exam.Questions,
		"hasAttempt":       lastAttempt.ID != "",
		"attemptId":        lastAttempt.ID,
		"attemptStatus":    lastAttempt.Status,
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

// CreateAdminExam handles POST /api/v1/admin/exams
func (h *Handler) CreateAdminExam(w http.ResponseWriter, r *http.Request) {
	var req CreateExamRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	startAt, err := time.Parse(time.RFC3339, req.StartAt)
	if err != nil {
		startAt = time.Now()
	}
	endAt, err := time.Parse(time.RFC3339, req.EndAt)
	if err != nil {
		endAt = time.Now().Add(24 * time.Hour)
	}

	status := req.Status
	if status == "" {
		status = "PUBLISHED"
	}

	exam := Exam{
		Title:              req.Title,
		Description:        req.Description,
		StartAt:            startAt,
		EndAt:              endAt,
		DurationMins:       req.DurationMins,
		TimingMode:         req.TimingMode,
		SectionLockPolicy:  req.SectionLockPolicy,
		RandomizeQuestions: req.RandomizeQuestions,
		Status:             status,
		MaxAttempts:        req.MaxAttempts,
		MaxTabSwitches:     req.MaxTabSwitches,
		EnableProctoring:   req.EnableProctoring,
	}

	if err := h.DB.Create(&exam).Error; err != nil {
		http.Error(w, `{"error":"Failed to create exam"}`, http.StatusInternalServerError)
		return
	}

	// Create questions if present
	for _, qReq := range req.Questions {
		optsBytes, _ := json.Marshal(qReq.Options)
		corrOptsBytes, _ := json.Marshal(qReq.CorrectOptionIds)
		tcBytes, _ := json.Marshal(qReq.Testcases)

		optsStr := string(optsBytes)
		corrOptsStr := string(corrOptsBytes)
		tcStr := string(tcBytes)

		q := Question{
			ExamID:           &exam.ID,
			Order:            qReq.Order,
			Type:             qReq.Type,
			Points:           qReq.Points,
			Prompt:           qReq.Prompt,
			Options:          &optsStr,
			CorrectOptionIds: &corrOptsStr,
			StarterCode:      qReq.StarterCode,
			Testcases:        &tcStr,
		}
		h.DB.Create(&q)
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(exam)
}
