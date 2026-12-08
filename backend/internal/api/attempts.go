package api

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"

	"backend/internal/models"

	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

func (s *Server) startAttempt(w http.ResponseWriter, r *http.Request) {
	studentID := userID(r)
	examID := chi.URLParam(r, "examId")
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", examID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	if exam.Status != models.ExamPublished {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Exam is not published")
		return
	}
	now := time.Now()
	if now.Before(exam.StartAt) || now.After(exam.EndAt) {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Exam is not currently active")
		return
	}
	var student models.User
	if err := s.DB.First(&student, "id = ?", studentID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Student not found")
		return
	}
	if !s.studentCanAccessExam(examID, &student) {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "You are not assigned to this exam")
		return
	}

	lockKey := "lock:attempt:start:" + examID + ":" + studentID
	if s.Cache != nil {
		locked, lockErr := s.Cache.TryLock(r.Context(), lockKey, 10*time.Second)
		if lockErr == nil && !locked {
			writeError(w, http.StatusConflict, "ATTEMPT_START_IN_PROGRESS", "An attempt is already being started. Please wait a moment.")
			return
		}
		if lockErr == nil {
			defer s.Cache.Unlock(context.Background(), lockKey)
		}
	}

	var attempt models.Attempt
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		var attempts []models.Attempt
		tx.Where("exam_id = ? AND student_id = ?", examID, studentID).Order("attempt_no DESC").Find(&attempts)
		submitted := 0
		for _, a := range attempts {
			if a.Status == models.AttemptSubmitted {
				submitted++
			}
			if a.Status == models.AttemptInProgress {
				attempt = a
				return nil
			}
		}
		if exam.MaxAttempts != nil && submitted >= *exam.MaxAttempts {
			return fmt.Errorf("max attempts reached")
		}
		order := s.orderedQuestionIDs(examID)
		if exam.RandomizeQuestions {
			order = shuffleStrings(order)
		}
		if exam.Mode == models.ExamModeDynamic {
			order = nil
		}
		attempt = models.Attempt{
			ID: newID(), ExamID: examID, StudentID: studentID, AttemptNo: len(attempts) + 1,
			StartedAt: now, Status: models.AttemptInProgress, SubmissionType: models.SubmissionNormal,
		}
		if len(order) > 0 {
			attempt.OrderMap = jsonValue(order)
		}
		return tx.Create(&attempt).Error
	})
	if err != nil {
		if err.Error() == "max attempts reached" {
			writeError(w, http.StatusForbidden, "FORBIDDEN", fmt.Sprintf("You have reached the maximum number of attempts (%d) for this exam.", *exam.MaxAttempts))
			return
		}
		dbError(w, err)
		return
	}
	s.storeAttemptDeadline(&attempt, &exam)
	s.invalidateStudentExamCache(examID, studentID)
	writeCreated(w, attemptBase(&attempt))
}

func attemptBase(a *models.Attempt) map[string]any {
	return map[string]any{
		"id": a.ID, "examId": a.ExamID, "studentId": a.StudentID, "startedAt": a.StartedAt,
		"status": a.Status, "orderMap": rawJSON(a.OrderMap), "attemptNo": a.AttemptNo,
	}
}

func rawJSON(j models.JSON) any {
	if j.IsEmpty() {
		return nil
	}
	return j
}

func (s *Server) orderedQuestionIDs(examID string) []string {
	var sections []models.ExamSection
	s.DB.Where("exam_id = ?", examID).Order("\"order\" ASC").Find(&sections)
	seen := map[string]bool{}
	var out []string
	for _, sec := range sections {
		var links []models.SectionQuestion
		s.DB.Where("section_id = ?", sec.ID).Order("\"order\" ASC").Find(&links)
		for _, l := range links {
			if !seen[l.QuestionID] {
				seen[l.QuestionID] = true
				out = append(out, l.QuestionID)
			}
		}
	}
	var questions []models.Question
	s.DB.Where("exam_id = ?", examID).Order("\"order\" ASC").Find(&questions)
	for _, q := range questions {
		if !seen[q.ID] {
			seen[q.ID] = true
			out = append(out, q.ID)
		}
	}
	return out
}

func shuffleStrings(in []string) []string {
	out := append([]string(nil), in...)
	for i := len(out) - 1; i > 0; i-- {
		j := int(time.Now().UnixNano()) % (i + 1)
		out[i], out[j] = out[j], out[i]
	}
	return out
}

type answerPayload struct {
	ChosenOptionIDs []string `json:"chosenOptionIds"`
	Code            string   `json:"code"`
	Language        string   `json:"language"`
	AudioAssetID    string   `json:"audioAssetId"`
	Text            string   `json:"text"`
}

func (s *Server) submitResponse(w http.ResponseWriter, r *http.Request) {
	attemptID := chi.URLParam(r, "attemptId")
	if !s.allowIdempotentRequest(w, r, "response", attemptID) {
		return
	}
	var in struct {
		QuestionID   string   `json:"questionId" validate:"required"`
		Answer       any      `json:"answer"`
		EarnedPoints *float64 `json:"earnedPoints"`
		Verdict      *string  `json:"verdict"`
		GradingMode  *string  `json:"gradingMode"`
	}
	if !decodeAndValidate(w, r, &in) {
		return
	}
	var a models.Attempt
	if err := s.DB.First(&a, "id = ?", attemptID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Attempt not found")
		return
	}
	if a.StudentID != userID(r) {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "You are not authorized to modify this attempt")
		return
	}
	if time.Now().After(s.effectiveAttemptDeadline(r.Context(), &a).Add(45 * time.Second)) {
		writeError(w, http.StatusForbidden, "TIME_EXPIRED", "The exam time has expired. Saved answers can no longer be changed.")
		return
	}
	var q models.Question
	if err := s.DB.First(&q, "id = ?", in.QuestionID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Question not found")
		return
	}
	if q.ExamID == nil || *q.ExamID != a.ExamID {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Forbidden: Question does not belong to this exam")
		return
	}

	answerJSON := jsonValue(in.Answer)
	var payload answerPayload
	_ = json.Unmarshal(answerJSON, &payload)

	if q.Type == models.QTypeCoding || q.Type == models.QTypeSQL {
		var cfg struct {
			ForbiddenKeywords string `json:"forbiddenKeywords"`
		}
		_ = json.Unmarshal(q.Config, &cfg)
		if blocked := findForbiddenKeyword(payload.Code, cfg.ForbiddenKeywords); blocked != "" {
			writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", `Forbidden keyword used: "`+blocked+`"`)
			return
		}
		if len(answerJSON) > 0 {
			var m map[string]any
			_ = json.Unmarshal(answerJSON, &m)
			if _, ok := m["code"]; ok {
				m["codeSizeBytes"] = len(payload.Code)
				answerJSON = jsonValue(m)
			}
		}
	}

	earned := in.EarnedPoints
	verdict := in.Verdict
	gradingMode := in.GradingMode
	if q.Type == models.QTypeMCQ {
		var correct []string
		_ = json.Unmarshal(q.CorrectOptionIDs, &correct)
		if len(correct) > 0 {
			pts, v := gradeMCQ(payload.ChosenOptionIDs, correct, q.Points)
			earned = &pts
			verdict = &v
			gm := "AUTO"
			gradingMode = &gm
		}
	}
	if q.Type == models.QTypeFill {
		pts, v := gradeFill(payload.Text, q)
		earned = &pts
		verdict = &v
		gm := "AUTO"
		gradingMode = &gm
	}

	var existing models.Response
	err := s.DB.Where("attempt_id = ? AND question_id = ?", attemptID, in.QuestionID).First(&existing).Error
	fields := map[string]any{"answer": answerJSON, "type": q.Type}
	if earned != nil {
		fields["earned_points"] = *earned
	}
	if verdict != nil {
		fields["verdict"] = *verdict
	}
	if gradingMode != nil {
		fields["grading_mode"] = *gradingMode
	}
	if q.Type == models.QTypeSpeaking && payload.AudioAssetID != "" {
		fields["audio_asset_id"] = payload.AudioAssetID
	}
	if err == nil {
		if err := s.DB.Model(&models.Response{}).Where("id = ?", existing.ID).Updates(fields).Error; err != nil {
			dbError(w, err)
			return
		}
	} else {
		resp := models.Response{ID: newID(), AttemptID: attemptID, QuestionID: in.QuestionID, Type: q.Type}
		if answerJSON != nil {
			resp.Answer = answerJSON
		}
		if earned != nil {
			resp.EarnedPoints = earned
		}
		if verdict != nil {
			resp.Verdict = verdict
		}
		if gradingMode != nil {
			resp.GradingMode = gradingMode
		}
		if v, ok := fields["audio_asset_id"].(string); ok {
			resp.AudioAssetID = &v
		}
		if err := s.DB.Create(&resp).Error; err != nil {
			dbError(w, err)
			return
		}
	}
	writeOK(w, map[string]any{"message": "Answer submitted successfully"})
}

func gradeMCQ(chosen, correct []string, points float64) (float64, string) {
	if len(chosen) == 0 || len(correct) == 0 {
		return 0, "FAIL"
	}
	matches, mismatches := 0, 0
	for _, c := range chosen {
		if containsString(correct, c) {
			matches++
		} else {
			mismatches++
		}
	}
	raw := (float64(matches-mismatches) / float64(len(correct))) * points
	if raw < 0 {
		raw = 0
	}
	raw = math.Round(raw*100) / 100
	if matches == len(correct) && mismatches == 0 {
		return raw, "PASS"
	}
	if raw > 0 {
		return raw, "PARTIAL"
	}
	return 0, "FAIL"
}

func findForbiddenKeyword(code, forbidden string) string {
	if forbidden == "" || code == "" {
		return ""
	}
	for _, kw := range strings.Split(forbidden, ",") {
		kw = strings.TrimSpace(kw)
		if kw == "" {
			continue
		}
		if strings.Contains(strings.ToLower(code), strings.ToLower(kw)) {
			return kw
		}
	}
	return ""
}

func configBool(j models.JSON, key string) bool {
	var m map[string]any
	if err := json.Unmarshal(j, &m); err != nil {
		return false
	}
	v, _ := m[key].(bool)
	return v
}

func (s *Server) submitAttempt(w http.ResponseWriter, r *http.Request) {
	if !s.allowIdempotentRequest(w, r, "submit", chi.URLParam(r, "attemptId")) {
		return
	}
	var in struct {
		SubmissionReason string `json:"submissionReason" validate:"omitempty,max=500"`
	}
	_ = decodeJSONNoFail(r, &in)
	s.finishAttempt(w, chi.URLParam(r, "attemptId"), true, in.SubmissionReason)
}

func decodeJSONNoFail(r *http.Request, dst any) bool {
	defer r.Body.Close()
	return json.NewDecoder(r.Body).Decode(dst) == nil
}

func (s *Server) finishAttempt(w http.ResponseWriter, attemptID string, checkStudent bool, reason string) {
	var a models.Attempt
	if err := s.DB.First(&a, "id = ?", attemptID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Attempt not found")
		return
	}
	if checkStudent && a.StudentID != "" && a.Status != models.AttemptInProgress {
		// still allow force submit through checkStudent=false
	}
	if a.Status != models.AttemptInProgress {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Attempt has already been "+strings.ToLower(a.Status))
		return
	}
	if checkStudent && reason == "" {
		if time.Now().After(s.effectiveAttemptDeadline(context.Background(), &a).Add(2 * time.Minute)) {
			writeError(w, http.StatusForbidden, "TIME_EXPIRED", "The submission window has closed for this attempt.")
			return
		}
	}

	var questions []models.Question
	s.DB.Where("exam_id = ?", a.ExamID).Find(&questions)
	var responses []models.Response
	s.DB.Where("attempt_id = ?", attemptID).Find(&responses)
	responseByQ := map[string]*models.Response{}
	for i := range responses {
		responseByQ[responses[i].QuestionID] = &responses[i]
	}

	total, max := 0.0, 0.0
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		for _, q := range questions {
			max += q.Points
			resp := responseByQ[q.ID]
			points := 0.0
			verdict := "FAIL"
			gm := "AUTO"
			feedback := ""
			if configBool(q.Config, "forceFullMarks") && resp != nil {
				points = q.Points
				verdict = "PASS"
				feedback = "Full marks awarded by staff override."
			} else if resp != nil {
				if resp.EarnedPoints != nil {
					points = *resp.EarnedPoints
				}
				if resp.Verdict != nil {
					verdict = *resp.Verdict
				}
				if q.Type == models.QTypeMCQ {
					var correct []string
					var ans answerPayload
					_ = json.Unmarshal(q.CorrectOptionIDs, &correct)
					_ = json.Unmarshal(resp.Answer, &ans)
					points, verdict = gradeMCQ(ans.ChosenOptionIDs, correct, q.Points)
				}
				if q.Type == models.QTypeFill {
					var ans answerPayload
					_ = json.Unmarshal(resp.Answer, &ans)
					points, verdict = gradeFill(ans.Text, q)
				}
			}
			total += points
			if resp != nil {
				if err := tx.Model(&models.Response{}).Where("id = ?", resp.ID).Updates(map[string]any{
					"earned_points": points, "verdict": verdict, "grading_mode": gm, "feedback": nullIfEmpty(feedback),
				}).Error; err != nil {
					return err
				}
			}
		}
		submissionType := models.SubmissionNormal
		if reason != "" {
			submissionType = models.SubmissionAuto
		}
		now := time.Now()
		return tx.Model(&models.Attempt{}).Where("id = ?", attemptID).Updates(map[string]any{
			"status": models.AttemptSubmitted, "submitted_at": now, "score": total, "max_score": max,
			"submission_type": submissionType, "submission_reason": nullIfEmpty(reason),
			"time_spent_sec": int(now.Sub(a.StartedAt).Seconds()),
		}).Error
	})
	if err != nil {
		dbError(w, err)
		return
	}
	var updated models.Attempt
	s.DB.First(&updated, "id = ?", attemptID)
	s.clearAttemptDeadline(attemptID)
	s.invalidateStudentExamCache(a.ExamID, a.StudentID)
	writeOK(w, toMap(&updated))
}

func nullIfEmpty(s string) any {
	if s == "" {
		return nil
	}
	return s
}

func (s *Server) getAttemptDetails(w http.ResponseWriter, r *http.Request) {
	var a models.Attempt
	if err := s.DB.First(&a, "id = ?", chi.URLParam(r, "attemptId")).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Attempt not found")
		return
	}
	if a.StudentID != userID(r) {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Forbidden: You do not have access to this attempt")
		return
	}
	m := s.attemptDetailMap(&a, false)
	writeOK(w, m)
}

func (s *Server) attemptDetailMap(a *models.Attempt, admin bool) map[string]any {
	m := map[string]any{
		"id": a.ID, "studentId": a.StudentID, "status": a.Status, "examId": a.ExamID,
		"startedAt": a.StartedAt, "submittedAt": a.SubmittedAt, "score": a.Score, "maxScore": a.MaxScore,
		"orderMap": rawJSON(a.OrderMap), "attemptNo": a.AttemptNo, "submissionType": a.SubmissionType,
		"submissionReason": a.SubmissionReason, "timeSpentSec": a.TimeSpentSec,
	}
	var responses []models.Response
	s.DB.Where("attempt_id = ?", a.ID).Find(&responses)
	rmaps := make([]map[string]any, 0, len(responses))
	for _, resp := range responses {
		rm := map[string]any{
			"id": resp.ID, "questionId": resp.QuestionID, "answer": rawJSON(resp.Answer), "type": resp.Type,
			"earnedPoints": resp.EarnedPoints, "verdict": resp.Verdict, "feedback": resp.Feedback,
			"gradingMode": resp.GradingMode, "audioAssetId": resp.AudioAssetID,
		}
		if admin {
			var q models.Question
			if err := s.DB.First(&q, "id = ?", resp.QuestionID).Error; err == nil {
				rm["question"] = toMap(&q)
			}
			var evals []models.Evaluation
			s.DB.Where("response_id = ?", resp.ID).Order("created_at DESC").Find(&evals)
			rm["evaluations"] = toMaps(evals)
		} else {
			rm["question"] = map[string]any{"id": resp.QuestionID}
		}
		rmaps = append(rmaps, rm)
	}
	m["responses"] = rmaps

	var exam models.Exam
	s.DB.First(&exam, "id = ?", a.ExamID)
	if admin {
		m["exam"] = map[string]any{"id": exam.ID, "title": exam.Title}
		var student models.User
		s.DB.First(&student, "id = ?", a.StudentID)
		m["student"] = map[string]any{"id": student.ID, "name": student.Name, "email": student.Email, "reg_no": student.RegNo}
	} else {
		em := map[string]any{
			"id": exam.ID, "title": exam.Title, "durationMins": exam.DurationMins, "timingMode": exam.TimingMode,
			"sectionLockPolicy": exam.SectionLockPolicy, "allowedLanguages": rawJSON(exam.AllowedLanguages),
			"maxAttempts": exam.MaxAttempts, "mode": exam.Mode, "dynamicQuestionCount": exam.DynamicQuestionCount,
			"enableProctoring": exam.EnableProctoring, "maxTabSwitches": exam.MaxTabSwitches,
		}
		var questions []models.Question
		s.DB.Where("exam_id = ?", exam.ID).Order("\"order\" ASC").Find(&questions)
		qmaps := make([]map[string]any, 0, len(questions))
		for _, q := range questions {
			qmaps = append(qmaps, map[string]any{"id": q.ID, "order": q.Order})
		}
		em["questions"] = qmaps
		var sections []models.ExamSection
		s.DB.Where("exam_id = ?", exam.ID).Order("\"order\" ASC").Find(&sections)
		smaps := make([]map[string]any, 0, len(sections))
		for _, sec := range sections {
			var links []models.SectionQuestion
			s.DB.Where("section_id = ?", sec.ID).Order("\"order\" ASC").Find(&links)
			lmaps := make([]map[string]any, 0, len(links))
			for _, l := range links {
				var q models.Question
				s.DB.First(&q, "id = ?", l.QuestionID)
				lmaps = append(lmaps, map[string]any{"questionId": l.QuestionID, "question": map[string]any{"id": q.ID, "order": q.Order}})
			}
			smaps = append(smaps, map[string]any{"id": sec.ID, "title": sec.Title, "order": sec.Order, "durationMins": sec.DurationMins, "sectionQuestions": lmaps})
		}
		em["sections"] = smaps
		if exam.Mode == models.ExamModeDynamic && !a.OrderMap.IsEmpty() {
			var order []string
			_ = json.Unmarshal(a.OrderMap, &order)
			allowed := map[string]bool{}
			for _, id := range order {
				allowed[id] = true
			}
			filtered := qmaps[:0]
			for _, qm := range qmaps {
				if allowed[qm["id"].(string)] {
					filtered = append(filtered, qm)
				}
			}
			em["questions"] = filtered
		}
		m["exam"] = em
	}
	return m
}

func (s *Server) getAttemptResults(w http.ResponseWriter, r *http.Request) {
	var a models.Attempt
	if err := s.DB.First(&a, "id = ?", chi.URLParam(r, "attemptId")).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Attempt not found")
		return
	}
	if a.StudentID != userID(r) {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Forbidden: You do not have access to this attempt")
		return
	}
	if a.Status != models.AttemptSubmitted {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Forbidden: Results are not available for this attempt yet")
		return
	}
	var exam models.Exam
	s.DB.First(&exam, "id = ?", a.ExamID)
	var questions []models.Question
	s.DB.Where("exam_id = ?", exam.ID).Order("\"order\" ASC").Find(&questions)
	qmaps := make([]map[string]any, 0, len(questions))
	hasManual := false
	for _, q := range questions {
		qm := toMap(&q)
		scrubQuestionForStudent(qm, &q)
		qmaps = append(qmaps, qm)
		if q.Type == models.QTypeEssay || q.Type == models.QTypeSpeaking {
			hasManual = true
		}
	}

	if !exam.ReleaseResults {
		writeOK(w, map[string]any{
			"id": a.ID, "studentId": a.StudentID, "status": a.Status, "startedAt": a.StartedAt,
			"submittedAt": a.SubmittedAt, "submissionType": a.SubmissionType, "submissionReason": a.SubmissionReason,
			"exam":      map[string]any{"id": exam.ID, "title": exam.Title, "questions": qmaps},
			"responses": []any{}, "isLocked": true, "hasManualGrading": hasManual,
			"message": func() string {
				if hasManual {
					return "Results are pending manual grading by staff. Please check back later."
				}
				return "Results are currently locked by the administrator."
			}(),
		})
		return
	}

	var responses []models.Response
	s.DB.Where("attempt_id = ?", a.ID).Find(&responses)
	rmaps := make([]map[string]any, 0, len(responses))
	for _, resp := range responses {
		var q models.Question
		s.DB.First(&q, "id = ?", resp.QuestionID)
		qm := toMap(&q)
		scrubQuestionForStudent(qm, &q)
		var evals []models.Evaluation
		s.DB.Where("response_id = ? AND is_final = ?", resp.ID, true).Order("created_at DESC").Limit(1).Find(&evals)
		rmaps = append(rmaps, map[string]any{
			"id": resp.ID, "questionId": resp.QuestionID, "answer": rawJSON(resp.Answer),
			"earnedPoints": resp.EarnedPoints, "verdict": resp.Verdict, "feedback": resp.Feedback,
			"question": qm, "evaluations": toMaps(evals),
		})
	}
	sort.SliceStable(rmaps, func(i, j int) bool {
		oi, _ := rmaps[i]["question"].(map[string]any)["order"].(float64)
		oj, _ := rmaps[j]["question"].(map[string]any)["order"].(float64)
		return oi < oj
	})
	rank, total := s.studentRank(exam.ID, a.StudentID)
	writeOK(w, map[string]any{
		"id": a.ID, "studentId": a.StudentID, "status": a.Status, "score": a.Score, "maxScore": a.MaxScore,
		"startedAt": a.StartedAt, "submittedAt": a.SubmittedAt, "submissionType": a.SubmissionType,
		"submissionReason": a.SubmissionReason, "exam": map[string]any{"id": exam.ID, "title": exam.Title, "maxAttempts": exam.MaxAttempts, "releaseResults": exam.ReleaseResults, "questions": qmaps},
		"responses": rmaps, "rank": rank, "totalParticipants": total,
	})
}

func scrubQuestionForStudent(m map[string]any, q *models.Question) {
	delete(m, "correctOptionIds")
	delete(m, "blanks")
	if q.Type == models.QTypeCoding && !q.Testcases.IsEmpty() {
		var tcs []map[string]any
		_ = json.Unmarshal(q.Testcases, &tcs)
		visible := make([]map[string]any, 0)
		for _, tc := range tcs {
			if hidden, _ := tc["isHidden"].(bool); !hidden {
				visible = append(visible, tc)
			}
		}
		m["testcases"] = visible
	}
}

func (s *Server) listStudentAttempts(w http.ResponseWriter, r *http.Request) {
	studentID := userID(r)
	var all []models.Attempt
	s.DB.Where("student_id = ? AND status = ?", studentID, models.AttemptSubmitted).Order("attempt_no DESC").Find(&all)
	latest := map[string]models.Attempt{}
	for _, a := range all {
		if _, ok := latest[a.ExamID]; !ok {
			latest[a.ExamID] = a
		}
	}
	out := make([]map[string]any, 0, len(latest))
	for _, a := range latest {
		var exam models.Exam
		s.DB.First(&exam, "id = ?", a.ExamID)
		score := s.recalcResponseScore(a.ID)
		out = append(out, map[string]any{
			"id": a.ID, "status": a.Status, "score": score, "maxScore": a.MaxScore,
			"startedAt": a.StartedAt, "submittedAt": a.SubmittedAt,
			"exam": map[string]any{"id": exam.ID, "title": exam.Title},
		})
	}
	sort.SliceStable(out, func(i, j int) bool {
		ti, _ := out[i]["submittedAt"].(time.Time)
		tj, _ := out[j]["submittedAt"].(time.Time)
		return ti.After(tj)
	})
	writeOK(w, out)
}

func (s *Server) recalcResponseScore(attemptID string) float64 {
	var responses []models.Response
	s.DB.Where("attempt_id = ?", attemptID).Find(&responses)
	total := 0.0
	for _, r := range responses {
		if r.EarnedPoints != nil {
			total += *r.EarnedPoints
		}
	}
	return total
}

func (s *Server) examLeaderboard(w http.ResponseWriter, r *http.Request) {
	limit := queryInt(r, "limit", 50)
	writeOK(w, s.leaderboard(chi.URLParam(r, "examId"), userID(r), limit))
}

func (s *Server) leaderboard(examID, currentStudent string, limit int) map[string]any {
	var attempts []models.Attempt
	s.DB.Where("exam_id = ? AND status = ? AND score IS NOT NULL", examID, models.AttemptSubmitted).Order("score DESC, time_spent_sec ASC, submitted_at ASC").Find(&attempts)
	best := map[string]models.Attempt{}
	for _, a := range attempts {
		cur, ok := best[a.StudentID]
		if !ok {
			best[a.StudentID] = a
			continue
		}
		as, cs := valOrZero(a.Score), valOrZero(cur.Score)
		if as > cs || (as == cs && a.TimeSpentSec < cur.TimeSpentSec) {
			best[a.StudentID] = a
		}
	}
	ranked := make([]models.Attempt, 0, len(best))
	for _, a := range best {
		ranked = append(ranked, a)
	}
	sort.SliceStable(ranked, func(i, j int) bool {
		si, sj := valOrZero(ranked[i].Score), valOrZero(ranked[j].Score)
		if si != sj {
			return si > sj
		}
		if ranked[i].TimeSpentSec != ranked[j].TimeSpentSec {
			return ranked[i].TimeSpentSec < ranked[j].TimeSpentSec
		}
		if ranked[i].SubmittedAt != nil && ranked[j].SubmittedAt != nil {
			return ranked[i].SubmittedAt.Before(*ranked[j].SubmittedAt)
		}
		return false
	})
	currentRank := any(nil)
	rows := make([]map[string]any, 0, limit)
	for i, a := range ranked {
		if a.StudentID == currentStudent {
			currentRank = i + 1
		}
		if i >= limit {
			continue
		}
		var u models.User
		s.DB.First(&u, "id = ?", a.StudentID)
		rows = append(rows, map[string]any{
			"rank": i + 1, "studentId": a.StudentID, "studentName": u.Name, "studentEmail": u.Email,
			"studentRegNo": u.RegNo, "score": valOrZero(a.Score), "maxScore": valOrZero(a.MaxScore),
			"timeSpentSec": a.TimeSpentSec, "submittedAt": a.SubmittedAt, "isCurrentStudent": a.StudentID == currentStudent,
		})
	}
	return map[string]any{"leaderboard": rows, "currentStudentRank": currentRank, "totalParticipants": len(ranked)}
}

func valOrZero(v *float64) float64 {
	if v == nil {
		return 0
	}
	return *v
}

func (s *Server) studentRank(examID, studentID string) (any, int) {
	lb := s.leaderboard(examID, studentID, 0)
	return lb["currentStudentRank"], lb["totalParticipants"].(int)
}

func (s *Server) listAttemptsForExam(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	page, pageSize := pageParams(r)
	q := strings.TrimSpace(r.URL.Query().Get("q"))

	var studentIDs []string
	if q != "" {
		var users []models.User
		s.DB.Where("role = ? AND (name ILIKE ? OR email ILIKE ? OR reg_no ILIKE ?)", models.RoleStudent, "%"+q+"%", "%"+q+"%", "%"+q+"%").Find(&users)
		for _, u := range users {
			studentIDs = append(studentIDs, u.ID)
		}
		if len(studentIDs) == 0 {
			writeOK(w, map[string]any{"data": []any{}, "meta": map[string]any{"page": page, "pageSize": pageSize, "totalCount": 0, "totalPages": 1}})
			return
		}
	}

	query := s.DB.Model(&models.Attempt{}).Where("exam_id = ?", examID)
	if len(studentIDs) > 0 {
		query = query.Where("student_id IN ?", studentIDs)
	}
	var all []models.Attempt
	query.Order("attempt_no DESC, submitted_at DESC").Find(&all)
	latest := map[string]models.Attempt{}
	for _, a := range all {
		if _, ok := latest[a.StudentID]; !ok {
			latest[a.StudentID] = a
		}
	}
	rows := make([]models.Attempt, 0, len(latest))
	for _, a := range latest {
		rows = append(rows, a)
	}
	sort.SliceStable(rows, func(i, j int) bool {
		if rows[i].SubmittedAt == nil {
			return false
		}
		if rows[j].SubmittedAt == nil {
			return true
		}
		return rows[i].SubmittedAt.After(*rows[j].SubmittedAt)
	})
	total := len(rows)
	start := (page - 1) * pageSize
	if start > total {
		start = total
	}
	end := start + pageSize
	if end > total {
		end = total
	}
	data := make([]map[string]any, 0, end-start)
	for _, a := range rows[start:end] {
		var u models.User
		s.DB.First(&u, "id = ?", a.StudentID)
		data = append(data, map[string]any{
			"id": a.ID, "status": a.Status, "score": s.recalcResponseScore(a.ID), "maxScore": a.MaxScore,
			"startedAt": a.StartedAt, "submittedAt": a.SubmittedAt, "attemptNo": a.AttemptNo,
			"submissionType": a.SubmissionType, "submissionReason": a.SubmissionReason,
			"student": map[string]any{"id": u.ID, "name": u.Name, "email": u.Email, "reg_no": u.RegNo},
		})
	}
	totalPages := int((int64(total) + int64(pageSize) - 1) / int64(pageSize))
	if totalPages < 1 {
		totalPages = 1
	}
	writeOK(w, map[string]any{"data": data, "meta": map[string]any{"page": page, "pageSize": pageSize, "totalCount": total, "totalPages": totalPages}})
}

func (s *Server) getAttemptForAdmin(w http.ResponseWriter, r *http.Request) {
	var a models.Attempt
	if err := s.DB.First(&a, "id = ?", chi.URLParam(r, "attemptId")).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Attempt not found")
		return
	}
	writeOK(w, s.attemptDetailMap(&a, true))
}

func (s *Server) resetAttempts(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ExamID     string   `json:"examId"`
		StudentIDs []string `json:"studentIds"`
		ResetAll   bool     `json:"resetAll"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if in.ExamID == "" || (!in.ResetAll && len(in.StudentIDs) == 0) {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Either resetAll must be true or studentIds must be provided")
		return
	}
	query := s.DB.Where("exam_id = ? AND status IN ?", in.ExamID, []string{models.AttemptSubmitted, models.AttemptInProgress})
	if !in.ResetAll {
		query = query.Where("student_id IN ?", in.StudentIDs)
	}
	var attemptIDs []string
	query.Model(&models.Attempt{}).Pluck("id", &attemptIDs)
	if len(attemptIDs) == 0 {
		writeOK(w, map[string]any{"deletedCount": 0, "message": "No attempts found to reset"})
		return
	}
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		var responseIDs []string
		tx.Model(&models.Response{}).Where("attempt_id IN ?", attemptIDs).Pluck("id", &responseIDs)
		if len(responseIDs) > 0 {
			tx.Where("response_id IN ?", responseIDs).Delete(&models.GradingJob{})
			tx.Where("response_id IN ?", responseIDs).Delete(&models.Evaluation{})
			tx.Where("response_id IN ?", responseIDs).Delete(&models.ResponseArtifact{})
			tx.Where("attempt_id IN ?", attemptIDs).Delete(&models.Response{})
		}
		tx.Where("attempt_id IN ?", attemptIDs).Delete(&models.AttemptSection{})
		tx.Where("attempt_id IN ?", attemptIDs).Delete(&models.ProctoringEvent{})
		return tx.Where("id IN ?", attemptIDs).Delete(&models.Attempt{}).Error
	})
	if err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"deletedCount": len(attemptIDs), "message": fmt.Sprintf("Successfully reset %d attempt(s)", len(attemptIDs))})
}

func (s *Server) resumeAttempts(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ExamID     string   `json:"examId"`
		StudentIDs []string `json:"studentIds"`
		ResumeAll  bool     `json:"resumeAll"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if in.ExamID == "" || (!in.ResumeAll && len(in.StudentIDs) == 0) {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Either resumeAll must be true or studentIds must be provided")
		return
	}
	query := s.DB.Where("exam_id = ? AND status = ?", in.ExamID, models.AttemptSubmitted)
	if !in.ResumeAll {
		query = query.Where("student_id IN ?", in.StudentIDs)
	}
	var attempts []models.Attempt
	query.Find(&attempts)
	now := time.Now()
	for _, a := range attempts {
		started := now.Add(-time.Duration(a.TimeSpentSec) * time.Second)
		s.DB.Model(&models.Attempt{}).Where("id = ?", a.ID).Updates(map[string]any{
			"status": models.AttemptInProgress, "submitted_at": nil, "started_at": started,
			"submission_type": models.SubmissionNormal, "submission_reason": nil,
		})
	}
	writeOK(w, map[string]any{"resumedCount": len(attempts), "message": fmt.Sprintf("Successfully resumed %d attempt(s)", len(attempts))})
}

func (s *Server) forceSubmitAttempt(w http.ResponseWriter, r *http.Request) {
	var in struct {
		SubmissionReason string `json:"submissionReason"`
	}
	_ = decodeJSONNoFail(r, &in)
	s.finishAttempt(w, chi.URLParam(r, "attemptId"), false, in.SubmissionReason)
}

func (s *Server) reevaluateAttempt(w http.ResponseWriter, r *http.Request) {
	var in struct {
		DryRun bool `json:"dryRun"`
	}
	_ = decodeJSONNoFail(r, &in)
	attemptID := chi.URLParam(r, "attemptId")
	var a models.Attempt
	if err := s.DB.First(&a, "id = ?", attemptID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Attempt not found")
		return
	}
	var questions []models.Question
	s.DB.Where("exam_id = ?", a.ExamID).Find(&questions)
	var responses []models.Response
	s.DB.Where("attempt_id = ?", attemptID).Find(&responses)
	byQ := map[string]*models.Response{}
	for i := range responses {
		byQ[responses[i].QuestionID] = &responses[i]
	}
	total, max := 0.0, 0.0
	updates := make([]map[string]any, 0)
	for _, q := range questions {
		max += q.Points
		resp := byQ[q.ID]
		if resp == nil {
			continue
		}
		points := 0.0
		verdict := "FAIL"
		if configBool(q.Config, "forceFullMarks") {
			points, verdict = q.Points, "PASS"
		} else if q.Type == models.QTypeMCQ {
			var correct []string
			var ans answerPayload
			_ = json.Unmarshal(q.CorrectOptionIDs, &correct)
			_ = json.Unmarshal(resp.Answer, &ans)
			points, verdict = gradeMCQ(ans.ChosenOptionIDs, correct, q.Points)
		} else {
			points = valOrZero(resp.EarnedPoints)
			if resp.Verdict != nil {
				verdict = *resp.Verdict
			}
		}
		total += points
		updates = append(updates, map[string]any{"questionId": q.ID, "earnedPoints": points, "verdict": verdict, "gradingMode": "AUTO"})
	}
	if in.DryRun {
		writeOK(w, map[string]any{"message": "Dry run complete", "newScore": total, "responseUpdates": updates})
		return
	}
	if err := s.DB.Transaction(func(tx *gorm.DB) error {
		for _, u := range updates {
			tx.Model(&models.Response{}).Where("attempt_id = ? AND question_id = ?", attemptID, u["questionId"]).
				Updates(map[string]any{"earned_points": u["earnedPoints"], "verdict": u["verdict"], "grading_mode": u["gradingMode"]})
		}
		return tx.Model(&models.Attempt{}).Where("id = ?", attemptID).Updates(map[string]any{"score": total, "max_score": max}).Error
	}); err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"message": "Re-evaluation complete", "newScore": total})
}

func (s *Server) applyReevaluation(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Score           float64 `json:"score"`
		MaxScore        float64 `json:"maxScore"`
		ResponseUpdates []struct {
			QuestionID   string  `json:"questionId"`
			EarnedPoints float64 `json:"earnedPoints"`
			Verdict      string  `json:"verdict"`
			GradingMode  string  `json:"gradingMode"`
			Feedback     string  `json:"feedback"`
		} `json:"responseUpdates"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	attemptID := chi.URLParam(r, "attemptId")
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		for _, u := range in.ResponseUpdates {
			tx.Model(&models.Response{}).Where("attempt_id = ? AND question_id = ?", attemptID, u.QuestionID).
				Updates(map[string]any{"earned_points": u.EarnedPoints, "verdict": u.Verdict, "grading_mode": u.GradingMode, "feedback": nullIfEmpty(u.Feedback)})
		}
		return tx.Model(&models.Attempt{}).Where("id = ?", attemptID).Updates(map[string]any{"score": in.Score, "max_score": in.MaxScore}).Error
	})
	if err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"message": "Re-evaluation applied successfully"})
}

// attemptDeadlineKey returns the Redis key holding an attempt's server-side deadline.
func attemptDeadlineKey(attemptID string) string {
	return "attempt:deadline:" + attemptID
}

// effectiveAttemptDeadline resolves the earlier of the exam end and the attempt
// duration limit. Redis is checked first so clients cannot extend their own time.
func (s *Server) effectiveAttemptDeadline(ctx context.Context, attempt *models.Attempt) time.Time {
	if s.Cache != nil {
		if raw, ok := s.Cache.Get(ctx, attemptDeadlineKey(attempt.ID)); ok {
			if unix, err := strconv.ParseInt(raw, 10, 64); err == nil {
				return time.Unix(unix, 0)
			}
		}
	}
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", attempt.ExamID).Error; err == nil {
		deadline := exam.EndAt
		if exam.DurationMins > 0 {
			durationDeadline := attempt.StartedAt.Add(time.Duration(exam.DurationMins) * time.Minute)
			if durationDeadline.Before(deadline) {
				deadline = durationDeadline
			}
		}
		return deadline
	}
	return attempt.StartedAt.Add(24 * time.Hour)
}

// storeAttemptDeadline caches the computed deadline with a TTL that survives the
// attempt so late submission checks stay consistent across API instances.
func (s *Server) storeAttemptDeadline(attempt *models.Attempt, exam *models.Exam) {
	if s.Cache == nil {
		return
	}
	deadline := exam.EndAt
	if exam.DurationMins > 0 {
		durationDeadline := attempt.StartedAt.Add(time.Duration(exam.DurationMins) * time.Minute)
		if durationDeadline.Before(deadline) {
			deadline = durationDeadline
		}
	}
	ttl := time.Until(deadline) + 2*time.Hour
	if ttl < time.Minute {
		ttl = time.Minute
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	_ = s.Cache.Set(ctx, attemptDeadlineKey(attempt.ID), strconv.FormatInt(deadline.Unix(), 10), ttl)
}

// clearAttemptDeadline removes the deadline key once an attempt is finalized.
func (s *Server) clearAttemptDeadline(attemptID string) {
	if s.Cache == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	s.Cache.Unlock(ctx, attemptDeadlineKey(attemptID))
}

// studentExamCacheKey returns the cache key for a student's exam briefing.
func studentExamCacheKey(examID, studentID string) string {
	return "student:exam:" + examID + ":" + studentID
}

// invalidateStudentExamCache clears a student's cached exam briefing after an
// attempt lifecycle change.
func (s *Server) invalidateStudentExamCache(examID, studentID string) {
	if s.Cache == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	s.Cache.Unlock(ctx, studentExamCacheKey(examID, studentID))
}

// gradeFill compares a fill-in-the-blank response against accepted answers.
func gradeFill(answer string, q models.Question) (float64, string) {
	var cfg struct {
		AcceptedAnswers []string `json:"acceptedAnswers"`
		CaseSensitive   bool     `json:"caseSensitive"`
	}
	_ = json.Unmarshal(q.Config, &cfg)
	normalized := strings.TrimSpace(answer)
	if !cfg.CaseSensitive {
		normalized = strings.ToLower(normalized)
	}
	for _, accepted := range cfg.AcceptedAnswers {
		candidate := strings.TrimSpace(accepted)
		if !cfg.CaseSensitive {
			candidate = strings.ToLower(candidate)
		}
		if candidate != "" && normalized == candidate {
			return q.Points, "PASS"
		}
	}
	return 0, "FAIL"
}
