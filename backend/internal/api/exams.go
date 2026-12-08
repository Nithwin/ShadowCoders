package api

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"backend/internal/models"

	"github.com/go-chi/chi/v5"
	"github.com/xuri/excelize/v2"
	"gorm.io/gorm"
)

type examInput struct {
	Title                string   `json:"title"`
	Description          *string  `json:"description"`
	StartAt              string   `json:"startAt"`
	EndAt                string   `json:"endAt"`
	DurationMins         int      `json:"durationMins"`
	TimingMode           string   `json:"timingMode"`
	SectionLockPolicy    string   `json:"sectionLockPolicy"`
	RandomizeQuestions   *bool    `json:"randomizeQuestions"`
	NegativeMarkPerWrong *float64 `json:"negativeMarkPerWrong"`
	MaxAttempts          *int     `json:"maxAttempts"`
	MaxTabSwitches       *int     `json:"maxTabSwitches"`
	AllowedLanguages     []string `json:"allowedLanguages"`
	ReleaseResults       *bool    `json:"releaseResults"`
	EnableProctoring     *bool    `json:"enableProctoring"`
	Mode                 *string  `json:"mode"`
	DynamicQuestionCount *int     `json:"dynamicQuestionCount"`
	DynamicTopics        []string `json:"dynamicTopics"`
	GenerationPrompt     *string  `json:"generationPrompt"`
}

func parseTime(s string) (time.Time, error) {
	for _, layout := range []string{time.RFC3339Nano, time.RFC3339, "2006-01-02T15:04", "2006-01-02T15:04:05"} {
		if t, err := time.Parse(layout, s); err == nil {
			return t, nil
		}
	}
	return time.Time{}, fmt.Errorf("invalid datetime: %s", s)
}

func toMap(v any) map[string]any {
	b, _ := json.Marshal(v)
	var m map[string]any
	_ = json.Unmarshal(b, &m)
	return m
}

func boolVal(p *bool, def bool) bool {
	if p == nil {
		return def
	}
	return *p
}

func (s *Server) createExam(w http.ResponseWriter, r *http.Request) {
	var in examInput
	if !decodeJSON(w, r, &in) {
		return
	}
	if len(in.Title) < 3 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Title must be at least 3 characters")
		return
	}
	start, err1 := parseTime(in.StartAt)
	end, err2 := parseTime(in.EndAt)
	if err1 != nil || err2 != nil {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid start date-time format")
		return
	}
	if !start.Before(end) {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Exam start date must be before the end date")
		return
	}
	e := models.Exam{
		ID: newID(), Title: in.Title, Description: in.Description, StartAt: start, EndAt: end,
		DurationMins: in.DurationMins, TimingMode: orDefault(in.TimingMode, models.TimingOverall),
		SectionLockPolicy:    orDefault(in.SectionLockPolicy, models.SectionLockNone),
		RandomizeQuestions:   boolVal(in.RandomizeQuestions, false),
		NegativeMarkPerWrong: in.NegativeMarkPerWrong, MaxAttempts: in.MaxAttempts,
		MaxTabSwitches: in.MaxTabSwitches, AllowedLanguages: jsonValue(in.AllowedLanguages),
		ReleaseResults: boolVal(in.ReleaseResults, true), EnableProctoring: boolVal(in.EnableProctoring, false),
		Mode:                 orDefault(derefString(in.Mode), models.ExamModeStandard),
		DynamicQuestionCount: in.DynamicQuestionCount, DynamicTopics: in.DynamicTopics,
		GenerationPrompt: in.GenerationPrompt, Status: models.ExamDraft,
	}
	if e.DynamicQuestionCount == nil {
		d := 5
		e.DynamicQuestionCount = &d
	}
	if e.DynamicTopics == nil {
		e.DynamicTopics = models.StringArray{}
	}
	if err := s.DB.Create(&e).Error; err != nil {
		dbError(w, err)
		return
	}
	for _, sec := range []struct {
		Title, Desc string
		Order       int
	}{
		{"Multiple Choice", "Answer multiple choice questions", 1},
		{"Coding", "Solve coding problems", 2},
		{"Essay", "Write essay responses", 3},
	} {
		d := sec.Desc
		s.DB.Create(&models.ExamSection{ID: newID(), ExamID: e.ID, Title: sec.Title, Order: sec.Order, Description: &d})
	}
	writeCreated(w, toMap(&e))
}

func (s *Server) listExams(w http.ResponseWriter, r *http.Request) {
	page, pageSize := pageParams(r)
	status := r.URL.Query().Get("status")
	q := r.URL.Query().Get("q")
	now := time.Now()

	query := s.DB.Model(&models.Exam{})
	if status != "" && status != "ALL" {
		if status == models.ExamClosed {
			query = query.Where("status = ? OR end_at < ?", models.ExamClosed, now)
		} else {
			query = query.Where("status = ?", status)
		}
	}
	if q != "" {
		query = query.Where("title ILIKE ? OR description ILIKE ?", "%"+q+"%", "%"+q+"%")
	}
	var total int64
	query.Count(&total)
	var exams []models.Exam
	order := "created_at DESC"
	switch r.URL.Query().Get("sort") {
	case "oldest":
		order = "created_at ASC"
	case "title":
		order = "title ASC"
	case "start":
		order = "start_at ASC"
	case "submissions":
		order = "(SELECT COUNT(*) FROM attempts WHERE attempts.exam_id = exams.id) DESC"
	}
	if err := query.Order(order).Offset((page - 1) * pageSize).Limit(pageSize).Find(&exams).Error; err != nil {
		dbError(w, err)
		return
	}
	ids := make([]string, 0, len(exams))
	for i := range exams {
		ids = append(ids, exams[i].ID)
	}
	counts := s.examCountsBatch(ids)
	data := make([]map[string]any, 0, len(exams))
	for i := range exams {
		m := toMap(&exams[i])
		m["negativeMarkPerWrong"] = dec(exams[i].NegativeMarkPerWrong)
		if row, ok := counts[exams[i].ID]; ok {
			m["_count"] = row
		} else {
			m["_count"] = map[string]int64{"questions": 0, "sections": 0, "attempts": 0}
		}
		data = append(data, m)
	}
	totalPages := int((total + int64(pageSize) - 1) / int64(pageSize))
	if totalPages < 1 {
		totalPages = 1
	}
	writeOK(w, map[string]any{"data": data, "meta": map[string]any{"page": page, "pageSize": pageSize, "totalCount": total, "totalPages": totalPages}})
}

// examStats returns aggregate exam counts for the admin overview. Published
// exams whose end date has passed are reported as closed so the counts match
// the status shown in the exam list.
func (s *Server) examStats(w http.ResponseWriter, r *http.Request) {
	now := time.Now()
	var total, draft, published, closed, attempts, submitted int64
	s.DB.Model(&models.Exam{}).Count(&total)
	s.DB.Model(&models.Exam{}).Where("status = ? AND end_at >= ?", models.ExamDraft, now).Count(&draft)
	s.DB.Model(&models.Exam{}).Where("status = ? AND end_at >= ?", models.ExamPublished, now).Count(&published)
	s.DB.Model(&models.Exam{}).Where("status = ? OR end_at < ?", models.ExamClosed, now).Count(&closed)
	s.DB.Model(&models.Attempt{}).Count(&attempts)
	s.DB.Model(&models.Attempt{}).Where("status = ?", models.AttemptSubmitted).Count(&submitted)
	writeOK(w, map[string]any{
		"total":     total,
		"draft":     draft,
		"published": published,
		"closed":    closed,
		"attempts":  attempts,
		"submitted": submitted,
	})
}

func dec(v *float64) any {
	if v == nil {
		return nil
	}
	return strconv.FormatFloat(*v, 'f', -1, 64)
}

func (s *Server) examCounts(examID string) map[string]int64 {
	var questions, sections, attempts int64
	s.DB.Model(&models.Question{}).Where("exam_id = ?", examID).Count(&questions)
	s.DB.Model(&models.ExamSection{}).Where("exam_id = ?", examID).Count(&sections)
	s.DB.Model(&models.Attempt{}).Where("exam_id = ?", examID).Count(&attempts)
	return map[string]int64{"questions": questions, "sections": sections, "attempts": attempts}
}

type examCountRow struct {
	ExamID string
	Count  int64
}

// examCountsBatch loads question, section, and attempt counts for many exams in
// three grouped queries instead of three queries per exam.
func (s *Server) examCountsBatch(examIDs []string) map[string]map[string]int64 {
	result := make(map[string]map[string]int64, len(examIDs))
	if len(examIDs) == 0 {
		return result
	}
	for _, id := range examIDs {
		result[id] = map[string]int64{"questions": 0, "sections": 0, "attempts": 0}
	}
	load := func(model any, key string) {
		var rows []examCountRow
		s.DB.Model(model).Select("exam_id, COUNT(*) AS count").Where("exam_id IN ?", examIDs).Group("exam_id").Scan(&rows)
		for _, row := range rows {
			if bucket, ok := result[row.ExamID]; ok {
				bucket[key] = row.Count
			}
		}
	}
	load(&models.Question{}, "questions")
	load(&models.ExamSection{}, "sections")
	load(&models.Attempt{}, "attempts")
	return result
}

func (s *Server) getExam(w http.ResponseWriter, r *http.Request) {
	m, err := s.examDetail(chi.URLParam(r, "examId"))
	if err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	writeOK(w, m)
}

func (s *Server) examDetail(examID string) (map[string]any, error) {
	var e models.Exam
	if err := s.DB.First(&e, "id = ?", examID).Error; err != nil {
		return nil, err
	}
	// Ensure default sections exist.
	for _, sec := range []struct {
		Title, Desc string
		Order       int
	}{{"Multiple Choice", "Answer multiple choice questions", 1}, {"Coding", "Solve coding problems", 2}, {"Essay", "Write essay responses", 3}} {
		var c int64
		s.DB.Model(&models.ExamSection{}).Where("exam_id = ? AND title = ?", examID, sec.Title).Count(&c)
		if c == 0 {
			d := sec.Desc
			s.DB.Create(&models.ExamSection{ID: newID(), ExamID: examID, Title: sec.Title, Order: sec.Order, Description: &d})
		}
	}

	m := toMap(&e)
	m["negativeMarkPerWrong"] = dec(e.NegativeMarkPerWrong)

	var sections []models.ExamSection
	s.DB.Where("exam_id = ?", examID).Order("\"order\" ASC").Find(&sections)
	sectionMaps := make([]map[string]any, 0, len(sections))
	for _, sec := range sections {
		sm := toMap(&sec)
		var links []models.SectionQuestion
		s.DB.Where("section_id = ?", sec.ID).Order("\"order\" ASC").Find(&links)
		items := make([]map[string]any, 0, len(links))
		for _, l := range links {
			var q models.Question
			if err := s.DB.First(&q, "id = ?", l.QuestionID).Error; err == nil {
				items = append(items, map[string]any{"id": l.ID, "sectionId": l.SectionID, "questionId": l.QuestionID, "order": l.Order, "question": toMap(&q)})
			}
		}
		sm["sectionQuestions"] = items
		sectionMaps = append(sectionMaps, sm)
	}
	m["sections"] = sectionMaps

	var questions []models.Question
	s.DB.Where("exam_id = ?", examID).Order("\"order\" ASC").Find(&questions)
	m["questions"] = toMaps(questions)

	var assignments []models.ExamAssignment
	s.DB.Where("exam_id = ?", examID).Find(&assignments)
	m["assignments"] = toMaps(assignments)
	m["_count"] = s.examCounts(examID)
	return m, nil
}

func toMaps[T any](items []T) []map[string]any {
	out := make([]map[string]any, 0, len(items))
	for i := range items {
		out = append(out, toMap(&items[i]))
	}
	return out
}

func (s *Server) updateExam(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "examId")
	var existing models.Exam
	if err := s.DB.First(&existing, "id = ?", id).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	var in map[string]any
	if !decodeJSON(w, r, &in) {
		return
	}
	updates := map[string]any{}
	col := func(k string) string {
		if v, ok := map[string]string{"startAt": "start_at", "endAt": "end_at", "durationMins": "duration_mins", "timingMode": "timing_mode", "sectionLockPolicy": "section_lock_policy", "randomizeQuestions": "randomize_questions", "negativeMarkPerWrong": "negative_mark_per_wrong", "maxAttempts": "max_attempts", "maxTabSwitches": "max_tab_switches", "allowedLanguages": "allowed_languages", "releaseResults": "release_results", "enableProctoring": "enable_proctoring", "dynamicQuestionCount": "dynamic_question_count", "dynamicTopics": "dynamic_topics", "generationPrompt": "generation_prompt"}[k]; ok {
			return v
		}
		return k
	}
	for _, k := range []string{"title", "description", "durationMins", "timingMode", "sectionLockPolicy", "randomizeQuestions", "negativeMarkPerWrong", "maxAttempts", "maxTabSwitches", "releaseResults", "enableProctoring", "mode", "dynamicQuestionCount", "generationPrompt"} {
		if v, ok := in[k]; ok {
			updates[col(k)] = v
		}
	}
	if v, ok := in["startAt"].(string); ok {
		if t, err := parseTime(v); err == nil {
			updates["start_at"] = t
		}
	}
	if v, ok := in["endAt"].(string); ok {
		if t, err := parseTime(v); err == nil {
			updates["end_at"] = t
		}
	}
	if v, ok := in["allowedLanguages"]; ok {
		updates["allowed_languages"] = jsonValue(v)
	}
	if v, ok := in["dynamicTopics"].([]any); ok {
		arr := make([]string, 0, len(v))
		for _, x := range v {
			if s, ok := x.(string); ok {
				arr = append(arr, s)
			}
		}
		updates["dynamic_topics"] = models.StringArray(arr)
	}
	if len(updates) > 0 {
		if err := s.DB.Model(&models.Exam{}).Where("id = ?", id).Updates(updates).Error; err != nil {
			dbError(w, err)
			return
		}
	}
	var updated models.Exam
	s.DB.First(&updated, "id = ?", id)
	m := toMap(&updated)
	m["negativeMarkPerWrong"] = dec(updated.NegativeMarkPerWrong)
	writeOK(w, m)
}

func (s *Server) deleteExam(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "examId")
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", id).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	var attemptCount int64
	s.DB.Model(&models.Attempt{}).Where("exam_id = ?", id).Count(&attemptCount)
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		var attemptIDs, responseIDs []string
		tx.Model(&models.Attempt{}).Where("exam_id = ?", id).Pluck("id", &attemptIDs)
		if len(attemptIDs) > 0 {
			tx.Model(&models.Response{}).Where("attempt_id IN ?", attemptIDs).Pluck("id", &responseIDs)
		}
		if len(responseIDs) > 0 {
			tx.Where("response_id IN ?", responseIDs).Delete(&models.GradingJob{})
			tx.Where("response_id IN ?", responseIDs).Delete(&models.ResponseArtifact{})
			tx.Where("response_id IN ?", responseIDs).Delete(&models.Evaluation{})
		}
		if len(attemptIDs) > 0 {
			tx.Where("attempt_id IN ?", attemptIDs).Delete(&models.Response{})
			tx.Where("attempt_id IN ?", attemptIDs).Delete(&models.AttemptSection{})
			tx.Where("attempt_id IN ?", attemptIDs).Delete(&models.ProctoringEvent{})
			tx.Where("exam_id = ?", id).Delete(&models.Attempt{})
		}
		var sectionIDs []string
		tx.Model(&models.ExamSection{}).Where("exam_id = ?", id).Pluck("id", &sectionIDs)
		if len(sectionIDs) > 0 {
			tx.Where("section_id IN ?", sectionIDs).Delete(&models.SectionQuestion{})
		}
		tx.Where("exam_id = ?", id).Delete(&models.Question{})
		tx.Where("exam_id = ?", id).Delete(&models.ExamSection{})
		tx.Where("exam_id = ?", id).Delete(&models.ExamAssignment{})
		tx.Where("exam_id = ?", id).Delete(&models.QuestionReport{})
		tx.Where("exam_id = ?", id).Delete(&models.DynamicExamSession{})
		tx.Where("exam_id = ?", id).Delete(&models.QuestionPool{})
		return tx.Delete(&models.Exam{}, "id = ?", id).Error
	})
	if err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"message": fmt.Sprintf("Exam and all related data deleted successfully. %d attempts were deleted.", attemptCount), "deletedAttempts": attemptCount})
}

func (s *Server) assignExam(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", examID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	var in struct {
		AssignToAll      bool     `json:"assignToAll"`
		CohortYear       *int     `json:"cohortYear"`
		CohortDepartment *string  `json:"cohortDepartment"`
		CohortSection    *string  `json:"cohortSection"`
		StudentIDs       []string `json:"studentIds"`
		RegNos           []string `json:"regNos"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if !in.AssignToAll && in.CohortYear == nil && in.CohortDepartment == nil && in.CohortSection == nil && len(in.StudentIDs) == 0 && len(in.RegNos) == 0 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Assignment requires assignToAll, cohort details, student IDs, or registration numbers")
		return
	}
	ids := in.StudentIDs
	if len(in.RegNos) > 0 {
		var users []models.User
		s.DB.Where("role = ? AND reg_no ILIKE ANY(?)", models.RoleStudent, pgArray(in.RegNos)).Find(&users)
		found := map[string]bool{}
		for _, u := range users {
			if u.RegNo != nil {
				found[strings.ToLower(*u.RegNo)] = true
			}
			ids = append(ids, u.ID)
		}
		var invalid []string
		for _, rn := range in.RegNos {
			if !found[strings.ToLower(strings.TrimSpace(rn))] {
				invalid = append(invalid, rn)
			}
		}
		if len(invalid) > 0 {
			writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid registration numbers: "+strings.Join(invalid, ", "))
			return
		}
	}
	a := models.ExamAssignment{
		ID: newID(), ExamID: examID, AssignToAll: in.AssignToAll,
		CohortYear: in.CohortYear, CohortDepartment: in.CohortDepartment, CohortSection: in.CohortSection,
	}
	if len(ids) > 0 {
		a.StudentIDs = jsonValue(ids)
	}
	if err := s.DB.Create(&a).Error; err != nil {
		dbError(w, err)
		return
	}
	writeCreated(w, toMap(&a))
}

func (s *Server) deleteAssignment(w http.ResponseWriter, r *http.Request) {
	if err := s.DB.Where("id = ? AND exam_id = ?", chi.URLParam(r, "assignmentId"), chi.URLParam(r, "examId")).Delete(&models.ExamAssignment{}).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"message": "Assignment deleted successfully"})
}

func (s *Server) publishExam(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "examId")
	var e models.Exam
	if err := s.DB.First(&e, "id = ?", id).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	if e.Status != models.ExamDraft {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Exam cannot be published. Current status: "+e.Status)
		return
	}
	var c int64
	s.DB.Model(&models.ExamAssignment{}).Where("exam_id = ?", id).Count(&c)
	if c == 0 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Exam cannot be published. You must assign it to at least one student or cohort first.")
		return
	}
	s.DB.Model(&models.Exam{}).Where("id = ?", id).Update("status", models.ExamPublished)
	e.Status = models.ExamPublished
	writeOK(w, toMap(&e))
}

func (s *Server) releaseResults(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ReleaseResults *bool `json:"releaseResults"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if in.ReleaseResults == nil {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "releaseResults must be a boolean")
		return
	}
	s.DB.Model(&models.Exam{}).Where("id = ?", chi.URLParam(r, "examId")).Update("release_results", *in.ReleaseResults)
	msg := "Results locked successfully"
	if *in.ReleaseResults {
		msg = "Results released successfully"
	}
	writeOK(w, map[string]any{"message": msg, "releaseResults": *in.ReleaseResults})
}

func (s *Server) generateExam(w http.ResponseWriter, r *http.Request) {
	writeOK(w, map[string]any{"message": "Generation started in background"})
}

func (s *Server) listStudentExams(w http.ResponseWriter, r *http.Request) {
	page, pageSize := pageParams(r)
	student, ok := s.currentUser(w, r)
	if !ok {
		return
	}
	filter := r.URL.Query().Get("filter")
	q := r.URL.Query().Get("q")
	now := time.Now()

	var exams []models.Exam
	query := s.DB.Where("status = ?", models.ExamPublished)
	if q != "" {
		query = query.Where("title ILIKE ? OR description ILIKE ?", "%"+q+"%", "%"+q+"%")
	}
	query.Order("start_at ASC").Find(&exams)

	filtered := make([]map[string]any, 0)
	for i := range exams {
		e := &exams[i]
		if !s.studentCanAccessExam(e.ID, student) {
			continue
		}
		submitted := s.studentSubmittedCount(e.ID, student.ID)
		switch filter {
		case "UPCOMING":
			if !e.StartAt.After(now) || submitted > 0 {
				continue
			}
		case "LIVE":
			if !(e.StartAt.Before(now) || e.StartAt.Equal(now)) || !e.EndAt.After(now) {
				continue
			}
			if e.MaxAttempts != nil && submitted >= int64(*e.MaxAttempts) {
				continue
			}
		case "COMPLETED":
			if !e.EndAt.Before(now) && submitted == 0 {
				continue
			}
		}
		m := toMap(e)
		latest := s.latestAttempt(e.ID, student.ID)
		m["hasAttempt"] = latest != nil && latest.Status == models.AttemptSubmitted
		if latest != nil {
			m["attemptId"] = latest.ID
			m["attemptStatus"] = latest.Status
			m["latestScore"] = dec(latest.Score)
			m["latestMaxScore"] = dec(latest.MaxScore)
		} else {
			m["attemptId"] = nil
			m["attemptStatus"] = nil
			m["latestScore"] = nil
			m["latestMaxScore"] = nil
		}
		var total, submittedCount int64
		s.DB.Model(&models.Attempt{}).Where("exam_id = ? AND student_id = ?", e.ID, student.ID).Count(&total)
		s.DB.Model(&models.Attempt{}).Where("exam_id = ? AND student_id = ? AND status = ?", e.ID, student.ID, models.AttemptSubmitted).Count(&submittedCount)
		m["attemptCount"] = total
		m["submittedAttemptCount"] = submittedCount
		filtered = append(filtered, m)
	}
	total := len(filtered)
	start := (page - 1) * pageSize
	if start > total {
		start = total
	}
	end := start + pageSize
	if end > total {
		end = total
	}
	totalPages := int((int64(total) + int64(pageSize) - 1) / int64(pageSize))
	if totalPages < 1 {
		totalPages = 1
	}
	writeOK(w, map[string]any{"data": filtered[start:end], "meta": map[string]any{"page": page, "pageSize": pageSize, "totalCount": total, "totalPages": totalPages}})
}

func (s *Server) getExamForStudent(w http.ResponseWriter, r *http.Request) {
	student, ok := s.currentUser(w, r)
	if !ok {
		return
	}
	id := chi.URLParam(r, "examId")
	if s.Cache != nil {
		if raw, ok := s.Cache.Get(r.Context(), studentExamCacheKey(id, student.ID)); ok {
			writeJSON(w, http.StatusOK, json.RawMessage(raw))
			return
		}
	}
	var e models.Exam
	if err := s.DB.First(&e, "id = ? AND status = ?", id, models.ExamPublished).Error; err != nil || !s.studentCanAccessExam(id, student) {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found or not accessible")
		return
	}
	var questions []models.Question
	s.DB.Where("exam_id = ?", id).Find(&questions)
	latest := s.latestAttempt(id, student.ID)

	visible := questions
	if e.Mode == models.ExamModeDynamic {
		visible = []models.Question{}
		if latest != nil && !latest.OrderMap.IsEmpty() {
			var order []string
			_ = json.Unmarshal(latest.OrderMap, &order)
			byID := map[string]models.Question{}
			for _, q := range questions {
				byID[q.ID] = q
			}
			for _, qid := range order {
				if q, ok := byID[qid]; ok {
					visible = append(visible, q)
				}
			}
		}
	}
	typeSet := map[string]bool{}
	qMaps := make([]map[string]any, 0, len(visible))
	for _, q := range visible {
		typeSet[q.Type] = true
		qMaps = append(qMaps, map[string]any{"id": q.ID, "type": q.Type, "difficulty": q.Difficulty})
	}
	m := toMap(&e)
	m["questions"] = qMaps
	m["hasAttempt"] = latest != nil
	if latest != nil {
		m["attemptId"] = latest.ID
		m["attemptStatus"] = latest.Status
	} else {
		m["attemptId"] = nil
		m["attemptStatus"] = nil
	}
	types := make([]string, 0, len(typeSet))
	for t := range typeSet {
		types = append(types, t)
	}
	m["questionTypes"] = types
	m["hasSpeakingQuestions"] = typeSet[models.QTypeSpeaking]
	var c int64
	s.DB.Model(&models.Attempt{}).Where("exam_id = ? AND student_id = ?", id, student.ID).Count(&c)
	m["attemptCount"] = c
	if s.Cache != nil {
		if raw, err := json.Marshal(m); err == nil {
			ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
			_ = s.Cache.Set(ctx, studentExamCacheKey(id, student.ID), string(raw), 10*time.Second)
			cancel()
		}
	}
	writeOK(w, m)
}

func (s *Server) studentCanAccessExam(examID string, student *models.User) bool {
	var assignments []models.ExamAssignment
	s.DB.Where("exam_id = ?", examID).Find(&assignments)
	for _, a := range assignments {
		if a.AssignToAll {
			return true
		}
		if !a.StudentIDs.IsEmpty() {
			var ids []string
			_ = json.Unmarshal(a.StudentIDs, &ids)
			if containsString(ids, student.ID) {
				return true
			}
		}
		hasCohort := a.CohortYear != nil || a.CohortDepartment != nil || a.CohortSection != nil
		if hasCohort {
			ok := true
			if a.CohortYear != nil && (student.Year == nil || *a.CohortYear != *student.Year) {
				ok = false
			}
			if a.CohortDepartment != nil && (student.Department == nil || !strings.EqualFold(*a.CohortDepartment, *student.Department)) {
				ok = false
			}
			if a.CohortSection != nil && (student.Section == nil || !strings.EqualFold(*a.CohortSection, *student.Section)) {
				ok = false
			}
			if ok {
				return true
			}
		}
	}
	return false
}

func (s *Server) latestAttempt(examID, studentID string) *models.Attempt {
	var a models.Attempt
	if err := s.DB.Where("exam_id = ? AND student_id = ?", examID, studentID).Order("attempt_no DESC").First(&a).Error; err != nil {
		return nil
	}
	return &a
}

func (s *Server) studentSubmittedCount(examID, studentID string) int64 {
	var c int64
	s.DB.Model(&models.Attempt{}).Where("exam_id = ? AND student_id = ? AND status = ?", examID, studentID, models.AttemptSubmitted).Count(&c)
	return c
}

func (s *Server) exportExamResults(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", examID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	var attempts []models.Attempt
	s.DB.Where("exam_id = ? AND status = ?", examID, models.AttemptSubmitted).Order("score DESC").Find(&attempts)

	f := excelize.NewFile()
	sheet := "Results"
	f.SetSheetName("Sheet1", sheet)
	headers := []string{"Student Name", "Email", "Reg No", "Attempt", "Score", "Max Score", "Submitted At"}
	for i, h := range headers {
		cell, _ := excelize.CoordinatesToCellName(i+1, 1)
		f.SetCellValue(sheet, cell, h)
	}
	for row, a := range attempts {
		var u models.User
		s.DB.First(&u, "id = ?", a.StudentID)
		values := []any{derefString(u.Name), u.Email, derefString(u.RegNo), a.AttemptNo, a.Score, a.MaxScore, a.SubmittedAt}
		for col, v := range values {
			cell, _ := excelize.CoordinatesToCellName(col+1, row+2)
			f.SetCellValue(sheet, cell, v)
		}
	}
	safe := strings.Map(func(r rune) rune {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') {
			return r
		}
		return '_'
	}, exam.Title)
	w.Header().Set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="exam_results_%s_%s.xlsx"`, safe, time.Now().Format("2006-01-02")))
	if err := f.Write(w); err != nil {
		writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to build export")
	}
}

func orDefault(v, def string) string {
	if v == "" {
		return def
	}
	return v
}

func derefString(v *string) string {
	if v == nil {
		return ""
	}
	return *v
}

func pgArray(items []string) string {
	escaped := make([]string, len(items))
	for i, s := range items {
		escaped[i] = `"` + strings.ReplaceAll(s, `"`, `\"`) + `"`
	}
	return "{" + strings.Join(escaped, ",") + "}"
}
