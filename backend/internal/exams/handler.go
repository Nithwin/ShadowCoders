package exams

import (
	"backend/pkg/cache"
	"backend/pkg/middleware"
	"encoding/json"
	"math"
	"net/http"
	"strconv"
	"time"

	"gorm.io/gorm"
)

// Handler holds the database instance for exam operations.
type Handler struct {
	DB *gorm.DB
}

// GetStudentExams fetches a paginated list of published exams available to the student.
// It supports filtering by time status (UPCOMING, LIVE, COMPLETED) and search query (q).
// Additionally, it calculates the requesting student's attempt statistics for each exam.
func (h *Handler) GetStudentExams(w http.ResponseWriter, r *http.Request) {
	// Step 1: Extract authenticated Student User ID from request context (set by AuthMiddleware)
	userID, ok := r.Context().Value(middleware.UserIDKey).(string)
	if !ok {
		http.Error(w, `{"error":"Unauthorized"}`, http.StatusUnauthorized)
		return
	}

	// Step 2: Parse and set default pagination and query filters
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

	// Step 3: Build GORM database query filtering by PUBLISHED status
	dbQuery := h.DB.Model(&Exam{}).Where("status = ?", "PUBLISHED")

	// Step 4: Apply time-based filters (UPCOMING, LIVE, COMPLETED) if provided
	now := time.Now()
	if filter == "UPCOMING" {
		dbQuery = dbQuery.Where("start_at > ?", now)
	} else if filter == "LIVE" {
		dbQuery = dbQuery.Where("start_at <= ? AND end_at >= ?", now, now)
	} else if filter == "COMPLETED" {
		dbQuery = dbQuery.Where("end_at < ?", now)
	}

	// Step 5: Apply text search filter on title if query string is present
	if searchQ != "" {
		dbQuery = dbQuery.Where("title ILIKE ?", "%"+searchQ+"%")
	}

	// Step 6: Count total matching records for pagination metadata
	var totalCount int64
	dbQuery.Count(&totalCount)

	// Step 7: Retrieve paginated list of exams ordered by start time
	offset := (page - 1) * pageSize
	var rawExams []Exam
	if err := dbQuery.Offset(offset).Limit(pageSize).Order("start_at DESC").Find(&rawExams).Error; err != nil {
		http.Error(w, `{"error":"Failed to fetch exams"}`, http.StatusInternalServerError)
		return
	}

	// Step 8: Enrich each exam record with student-specific attempt metrics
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

		// Struct to receive raw attempt metadata from database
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

		// Populate attempt summary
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

	// Step 9: Calculate total pages count
	totalPages := int(math.Ceil(float64(totalCount) / float64(pageSize)))

	// Step 10: Send structured JSON response with data and pagination metadata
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

// GetStudentExamByID retrieves a specific exam by ID along with its questions
// and student attempt history for the exam detail/start page.
func (h *Handler) GetStudentExamByID(w http.ResponseWriter, r *http.Request) {
	// Step 1: Extract path parameter 'id' and student user ID from context
	examID := r.PathValue("id")
	userID, _ := r.Context().Value(middleware.UserIDKey).(string)

	// Step 2: Fetch exam and preload associated questions from database
	var exam Exam
	if err := h.DB.Preload("Questions").First(&exam, "id = ?", examID).Error; err != nil {
		http.Error(w, `{"error":"Exam not found"}`, http.StatusNotFound)
		return
	}

	// Step 3: Query student's latest attempt record for this exam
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

	// Step 4: Construct combined response object containing exam, questions, and attempt state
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

	// Step 5: Send JSON response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

// CreateAdminExam allows Staff and Admin users to create a new exam with questions.
func (h *Handler) CreateAdminExam(w http.ResponseWriter, r *http.Request) {
	// Step 1: Parse JSON request body into CreateExamRequest DTO
	var req CreateExamRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	// Step 2: Parse ISO start and end timestamp strings into Go time.Time
	startAt, err := time.Parse(time.RFC3339, req.StartAt)
	if err != nil {
		startAt = time.Now()
	}
	endAt, err := time.Parse(time.RFC3339, req.EndAt)
	if err != nil {
		endAt = time.Now().Add(24 * time.Hour)
	}

	// Step 3: Set default status to PUBLISHED if empty
	status := req.Status
	if status == "" {
		status = "PUBLISHED"
	}

	// Step 4: Construct Exam model instance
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

	// Step 5: Save Exam to PostgreSQL database
	if err := h.DB.Create(&exam).Error; err != nil {
		http.Error(w, `{"error":"Failed to create exam"}`, http.StatusInternalServerError)
		return
	}

	// Step 6: Create associated Question records if supplied in payload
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

	// Step 7: Flush Redis cache for exam listings
	if cache.GlobalCache != nil {
		_ = cache.GlobalCache.FlushPrefix("exams")
	}

	// Step 8: Return HTTP 201 Created response
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(exam)
}

// UpdateAdminExam modifies an existing exam's settings, dates, or status (DRAFT, PUBLISHED, CLOSED).
func (h *Handler) UpdateAdminExam(w http.ResponseWriter, r *http.Request) {
	// Step 1: Extract exam ID from path parameters
	examID := r.PathValue("id")

	// Step 2: Query target exam from database
	var exam Exam
	if err := h.DB.First(&exam, "id = ?", examID).Error; err != nil {
		http.Error(w, `{"error":"Exam not found"}`, http.StatusNotFound)
		return
	}

	// Step 3: Decode JSON request payload containing updated fields
	var req UpdateExamRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	// Step 4: Apply provided fields to exam instance
	if req.Title != nil {
		exam.Title = *req.Title
	}
	if req.Description != nil {
		exam.Description = req.Description
	}
	if req.StartAt != nil {
		if parsed, err := time.Parse(time.RFC3339, *req.StartAt); err == nil {
			exam.StartAt = parsed
		}
	}
	if req.EndAt != nil {
		if parsed, err := time.Parse(time.RFC3339, *req.EndAt); err == nil {
			exam.EndAt = parsed
		}
	}
	if req.DurationMins != nil {
		exam.DurationMins = *req.DurationMins
	}
	if req.Status != nil {
		exam.Status = *req.Status
	}
	if req.MaxAttempts != nil {
		exam.MaxAttempts = req.MaxAttempts
	}
	if req.MaxTabSwitches != nil {
		exam.MaxTabSwitches = req.MaxTabSwitches
	}
	if req.EnableProctoring != nil {
		exam.EnableProctoring = *req.EnableProctoring
	}

	// Step 5: Save updated exam to PostgreSQL database
	if err := h.DB.Save(&exam).Error; err != nil {
		http.Error(w, `{"error":"Failed to update exam"}`, http.StatusInternalServerError)
		return
	}

	// Step 6: Flush Redis cache for exam listings
	if cache.GlobalCache != nil {
		_ = cache.GlobalCache.FlushPrefix("exams")
	}

	// Step 7: Return updated exam JSON response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(exam)
}

// DeleteAdminExam permanently removes an exam and its associated questions from the database.
func (h *Handler) DeleteAdminExam(w http.ResponseWriter, r *http.Request) {
	// Step 1: Extract exam ID from path parameters
	examID := r.PathValue("id")

	// Step 2: Verify exam existence in database
	var exam Exam
	if err := h.DB.First(&exam, "id = ?", examID).Error; err != nil {
		http.Error(w, `{"error":"Exam not found"}`, http.StatusNotFound)
		return
	}

	// Step 3: Delete associated questions first (foreign key cascade cleanup)
	h.DB.Where("exam_id = ?", examID).Delete(&Question{})

	// Step 4: Delete the exam record itself
	if err := h.DB.Delete(&exam).Error; err != nil {
		http.Error(w, `{"error":"Failed to delete exam"}`, http.StatusInternalServerError)
		return
	}

	// Step 5: Flush Redis cache for exam listings
	if cache.GlobalCache != nil {
		_ = cache.GlobalCache.FlushPrefix("exams")
	}

	// Step 6: Return HTTP 200 success response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]bool{"success": true})
}

// GetAdminExams lists all exams (DRAFT, PUBLISHED, CLOSED) for Admin/Staff dashboard.
func (h *Handler) GetAdminExams(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	searchQ := query.Get("q")

	dbQuery := h.DB.Model(&Exam{})
	if searchQ != "" {
		dbQuery = dbQuery.Where("title ILIKE ?", "%"+searchQ+"%")
	}

	var examsList []Exam
	if err := dbQuery.Order("created_at DESC").Preload("Questions").Find(&examsList).Error; err != nil {
		http.Error(w, `{"error":"Failed to fetch exams"}`, http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(examsList)
}

// GetAdminExamByID retrieves an exam by ID with questions for admin editor.
func (h *Handler) GetAdminExamByID(w http.ResponseWriter, r *http.Request) {
	examID := r.PathValue("id")

	var exam Exam
	if err := h.DB.Preload("Questions").First(&exam, "id = ?", examID).Error; err != nil {
		http.Error(w, `{"error":"Exam not found"}`, http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(exam)
}



