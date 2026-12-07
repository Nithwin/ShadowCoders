package api

import (
	"net/http"
	"time"

	"backend/internal/models"

	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

func (s *Server) recordProctoringEvent(w http.ResponseWriter, r *http.Request) {
	var in struct {
		AttemptID   string         `json:"attemptId"`
		EventType   string         `json:"eventType"`
		Severity    string         `json:"severity"`
		Description *string        `json:"description"`
		Metadata    map[string]any `json:"metadata"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if in.Severity == "" {
		in.Severity = "medium"
	}
	event := models.ProctoringEvent{
		ID: newID(), AttemptID: in.AttemptID, EventType: in.EventType, Severity: in.Severity,
		Description: in.Description, Timestamp: time.Now(), Metadata: jsonValue(in.Metadata),
	}
	if err := s.DB.Create(&event).Error; err != nil {
		dbError(w, err)
		return
	}
	if containsSubstring(in.EventType, "EYE") || in.EventType == "EYES_CLOSED" || in.EventType == "LOOKING_AWAY" {
		s.DB.Model(&models.Attempt{}).Where("id = ?", in.AttemptID).UpdateColumn("eye_tracking_violations", gorm.Expr("eye_tracking_violations + 1"))
	}
	if containsSubstring(in.EventType, "HEAD") || in.EventType == "HEAD_TURNED_AWAY" {
		s.DB.Model(&models.Attempt{}).Where("id = ?", in.AttemptID).UpdateColumn("head_tracking_violations", gorm.Expr("head_tracking_violations + 1"))
	}
	writeOK(w, map[string]any{"success": true, "data": event})
}

func (s *Server) listProctoringEvents(w http.ResponseWriter, r *http.Request) {
	var events []models.ProctoringEvent
	if err := s.DB.Where("attempt_id = ?", chi.URLParam(r, "attemptId")).Order("timestamp ASC").Find(&events).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"success": true, "data": events})
}

func (s *Server) proctoringStats(w http.ResponseWriter, r *http.Request) {
	attemptID := chi.URLParam(r, "attemptId")
	var a models.Attempt
	if err := s.DB.First(&a, "id = ?", attemptID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Attempt not found")
		return
	}
	var events []models.ProctoringEvent
	s.DB.Where("attempt_id = ?", attemptID).Order("timestamp ASC").Find(&events)
	counts := map[string]int64{}
	for _, e := range events {
		counts[e.EventType]++
	}
	writeOK(w, map[string]any{"success": true, "data": map[string]any{
		"totalEyeViolations": a.EyeTrackingViolations, "totalHeadViolations": a.HeadTrackingViolations,
		"totalViolations": a.EyeTrackingViolations + a.HeadTrackingViolations, "eventCounts": counts, "events": events,
	}})
}

func (s *Server) recentProctoringEvents(w http.ResponseWriter, r *http.Request) {
	limit := queryInt(r, "limit", 10)
	var events []models.ProctoringEvent
	if err := s.DB.Where("attempt_id = ?", chi.URLParam(r, "attemptId")).Order("timestamp DESC").Limit(limit).Find(&events).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"success": true, "data": events})
}

func (s *Server) createReport(w http.ResponseWriter, r *http.Request) {
	var in struct {
		QuestionID  string `json:"questionId"`
		ExamID      string `json:"examId"`
		Description string `json:"description"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	var existing models.QuestionReport
	if err := s.DB.Where("question_id = ? AND status <> ?", in.QuestionID, models.ReportResolved).First(&existing).Error; err == nil {
		writeCreated(w, map[string]any{"success": true, "data": s.reportMap(&existing)})
		return
	}
	rep := models.QuestionReport{ID: newID(), QuestionID: in.QuestionID, StudentID: userID(r), ExamID: in.ExamID, Status: models.ReportOpen}
	if in.Description != "" {
		rep.Description = &in.Description
	}
	if err := s.DB.Create(&rep).Error; err != nil {
		dbError(w, err)
		return
	}
	writeCreated(w, map[string]any{"success": true, "data": s.reportMap(&rep)})
}

func (s *Server) reportMap(rep *models.QuestionReport) map[string]any {
	m := toMap(rep)
	var student models.User
	if err := s.DB.First(&student, "id = ?", rep.StudentID).Error; err == nil {
		name := student.Email
		if student.Name != nil {
			name = *student.Name
		}
		m["student"] = map[string]any{"id": student.ID, "name": name, "email": student.Email, "reg_no": student.RegNo}
	}
	var q models.Question
	if err := s.DB.First(&q, "id = ?", rep.QuestionID).Error; err == nil {
		m["question"] = toMap(&q)
	}
	var e models.Exam
	if err := s.DB.First(&e, "id = ?", rep.ExamID).Error; err == nil {
		m["exam"] = map[string]any{"id": e.ID, "title": e.Title}
	}
	return m
}

func (s *Server) listReports(w http.ResponseWriter, r *http.Request) {
	q := s.DB.Model(&models.QuestionReport{})
	if v := r.URL.Query().Get("examId"); v != "" {
		q = q.Where("exam_id = ?", v)
	}
	if v := r.URL.Query().Get("status"); v != "" {
		q = q.Where("status = ?", v)
	}
	var reports []models.QuestionReport
	if err := q.Order("created_at DESC").Find(&reports).Error; err != nil {
		dbError(w, err)
		return
	}
	rows := make([]map[string]any, 0, len(reports))
	for i := range reports {
		rows = append(rows, s.reportMap(&reports[i]))
	}
	writeOK(w, map[string]any{"success": true, "data": rows})
}

func (s *Server) updateReportStatus(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Status string `json:"status"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if in.Status == "" {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Status is required")
		return
	}
	if err := s.DB.Model(&models.QuestionReport{}).Where("id = ?", chi.URLParam(r, "reportId")).Update("status", in.Status).Error; err != nil {
		dbError(w, err)
		return
	}
	var rep models.QuestionReport
	s.DB.First(&rep, "id = ?", chi.URLParam(r, "reportId"))
	writeOK(w, map[string]any{"success": true, "data": s.reportMap(&rep)})
}
