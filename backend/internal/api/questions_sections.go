package api

import (
	"encoding/json"
	"net/http"

	"backend/internal/models"

	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type questionInput struct {
	Type             string  `json:"type"`
	Prompt           *string `json:"prompt"`
	Order            int     `json:"order"`
	Points           float64 `json:"points"`
	Options          any     `json:"options"`
	CorrectOptionIDs any     `json:"correctOptionIds"`
	StarterCode      *string `json:"starterCode"`
	Testcases        any     `json:"testcases"`
	LanguageHints    any     `json:"languageHints"`
	WordLimit        *int    `json:"wordLimit"`
	MediaAssetID     *string `json:"mediaAssetId"`
	PassageAssetID   *string `json:"passageAssetId"`
	MaxDurationSec   *int    `json:"maxDurationSec"`
	ClozeTemplate    *string `json:"clozeTemplate"`
	Blanks           any     `json:"blanks"`
	ClozeConfig      any     `json:"clozeConfig"`
	Config           any     `json:"config"`
	Language         *string `json:"language"`
	MaxListenCount   *int    `json:"maxListenCount"`
	MaxReattempts    *int    `json:"maxReattempts"`
}

func (s *Server) listExamQuestions(w http.ResponseWriter, r *http.Request) {
	var questions []models.Question
	if err := s.DB.Where("exam_id = ?", chi.URLParam(r, "examId")).Order("\"order\" ASC").Find(&questions).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, toMaps(questions))
}

func (s *Server) addQuestions(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", examID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	var body struct {
		Questions []questionInput `json:"questions"`
	}
	if !decodeJSON(w, r, &body) {
		return
	}
	if len(body.Questions) == 0 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "At least one question must be provided")
		return
	}
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		for _, in := range body.Questions {
			q := models.Question{
				ID: newID(), ExamID: &examID, Order: in.Order, Points: in.Points, Type: in.Type,
				Prompt: in.Prompt, Options: jsonValue(in.Options), CorrectOptionIDs: jsonValue(in.CorrectOptionIDs),
				StarterCode: in.StarterCode, Testcases: jsonValue(in.Testcases), LanguageHints: jsonValue(in.LanguageHints),
				WordLimit: in.WordLimit, MediaAssetID: in.MediaAssetID, PassageAssetID: in.PassageAssetID,
				MaxDurationSec: in.MaxDurationSec, ClozeTemplate: in.ClozeTemplate, ClozeConfig: jsonValue(in.ClozeConfig),
				Blanks: jsonValue(in.Blanks), Language: in.Language, Difficulty: models.DifficultyMedium, Status: models.QuestionActive,
			}
			if in.Config != nil {
				q.Config = jsonValue(in.Config)
			}
			if in.Type == models.QTypeListening && in.MaxListenCount != nil {
				q.Config = jsonValue(map[string]any{"maxListenCount": *in.MaxListenCount})
			}
			if in.Type == models.QTypeSpeaking && in.MaxReattempts != nil {
				q.Config = jsonValue(map[string]any{"maxReattempts": *in.MaxReattempts})
			}
			if err := tx.Create(&q).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		dbError(w, err)
		return
	}
	writeCreated(w, map[string]any{"message": "Questions added successfully", "count": len(body.Questions)})
}

func (s *Server) getAttemptQuestion(w http.ResponseWriter, r *http.Request) {
	attemptID := chi.URLParam(r, "attemptId")
	questionID := chi.URLParam(r, "questionId")

	var a models.Attempt
	if err := s.DB.First(&a, "id = ?", attemptID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Attempt not found")
		return
	}
	if a.StudentID != userID(r) {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Forbidden: You do not have access to this attempt")
		return
	}
	if a.Status != models.AttemptInProgress {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Cannot fetch question. Attempt status is "+a.Status)
		return
	}
	var q models.Question
	if err := s.DB.First(&q, "id = ?", questionID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Question not found")
		return
	}
	if q.ExamID == nil || *q.ExamID != a.ExamID {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Forbidden: Question is not part of this exam")
		return
	}

	m := toMap(&q)
	delete(m, "correctOptionIds")
	delete(m, "blanks")
	if q.Type == models.QTypeCoding || q.Type == models.QTypeSQL {
		var tcs []map[string]any
		_ = json.Unmarshal(q.Testcases, &tcs)
		visible := make([]map[string]any, 0)
		for _, tc := range tcs {
			if hidden, _ := tc["isHidden"].(bool); !hidden {
				visible = append(visible, map[string]any{"input": tc["input"], "expectedOutput": tc["expectedOutput"]})
			}
		}
		m["testcases"] = visible
	} else {
		delete(m, "testcases")
	}
	if q.MediaAssetID != nil {
		var asset models.Asset
		if err := s.DB.First(&asset, "id = ?", *q.MediaAssetID).Error; err == nil {
			m["mediaAsset"] = map[string]any{"id": asset.ID, "url": asset.URL, "kind": asset.Kind}
		}
	}
	var openReports int64
	s.DB.Model(&models.QuestionReport{}).Where("question_id = ? AND status = ?", q.ID, models.ReportOpen).Count(&openReports)
	m["isReported"] = openReports > 0
	writeOK(w, m)
}

func (s *Server) updateQuestion(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "questionId")
	var q models.Question
	if err := s.DB.First(&q, "id = ?", id).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Question not found")
		return
	}
	var in map[string]any
	if !decodeJSON(w, r, &in) {
		return
	}
	if pts, ok := in["points"].(float64); ok && pts != q.Points {
		var responses int64
		s.DB.Model(&models.Response{}).Where("question_id = ?", id).Count(&responses)
		if responses > 0 {
			writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Cannot change points for a question that has already been answered. This would corrupt existing exam scores.")
			return
		}
	}
	updates := map[string]any{}
	col := func(k string) string {
		if v, ok := map[string]string{"correctOptionIds": "correct_option_ids", "starterCode": "starter_code", "wordLimit": "word_limit", "mediaAssetId": "media_asset_id", "passageAssetId": "passage_asset_id", "maxDurationSec": "max_duration_sec", "clozeTemplate": "cloze_template", "clozeConfig": "cloze_config", "languageHints": "language_hints"}[k]; ok {
			return v
		}
		return k
	}
	for _, k := range []string{"order", "points", "prompt", "starterCode", "wordLimit", "mediaAssetId", "passageAssetId", "maxDurationSec", "clozeTemplate", "language", "languageHints"} {
		if v, ok := in[k]; ok {
			updates[col(k)] = v
		}
	}
	for _, k := range []string{"options", "correctOptionIds", "testcases", "config", "blanks", "clozeConfig"} {
		if v, ok := in[k]; ok {
			updates[col(k)] = jsonValue(v)
		}
	}
	if len(updates) > 0 {
		if err := s.DB.Model(&models.Question{}).Where("id = ?", id).Updates(updates).Error; err != nil {
			dbError(w, err)
			return
		}
	}
	var updated models.Question
	s.DB.First(&updated, "id = ?", id)
	writeOK(w, toMap(&updated))
}

func (s *Server) deleteQuestion(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "questionId")
	var q models.Question
	if err := s.DB.First(&q, "id = ?", id).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Question not found")
		return
	}
	var responses int64
	s.DB.Model(&models.Response{}).Where("question_id = ?", id).Count(&responses)
	if responses > 0 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Cannot delete a question that has already been answered by students.")
		return
	}
	if err := s.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("question_id = ?", id).Delete(&models.SectionQuestion{}).Error; err != nil {
			return err
		}
		return tx.Delete(&models.Question{}, "id = ?", id).Error
	}); err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"message": "Question deleted successfully"})
}

func (s *Server) listSections(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", examID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	var sections []models.ExamSection
	s.DB.Where("exam_id = ?", examID).Order("\"order\" ASC").Find(&sections)
	out := make([]map[string]any, 0, len(sections))
	for _, sec := range sections {
		var links []models.SectionQuestion
		s.DB.Where("section_id = ?", sec.ID).Order("\"order\" ASC").Find(&links)
		questions := make([]map[string]any, 0, len(links))
		for _, l := range links {
			var q models.Question
			if err := s.DB.First(&q, "id = ?", l.QuestionID).Error; err == nil {
				questions = append(questions, map[string]any{
					"questionId": l.QuestionID,
					"order":      l.Order,
					"question":   map[string]any{"id": q.ID, "type": q.Type, "prompt": q.Prompt, "points": q.Points, "order": q.Order},
				})
			}
		}
		out = append(out, map[string]any{
			"id": sec.ID, "title": sec.Title, "description": sec.Description,
			"order": sec.Order, "durationMins": sec.DurationMins, "questions": questions,
		})
	}
	writeOK(w, out)
}

func (s *Server) createSection(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", examID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	var in struct {
		Title        string  `json:"title"`
		Order        int     `json:"order"`
		Description  *string `json:"description"`
		DurationMins *int    `json:"durationMins"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if len(in.Title) < 3 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Section title must be at least 3 characters")
		return
	}
	sec := models.ExamSection{ID: newID(), ExamID: examID, Title: in.Title, Order: in.Order, Description: in.Description, DurationMins: in.DurationMins}
	if err := s.DB.Create(&sec).Error; err != nil {
		dbError(w, err)
		return
	}
	s.syncExamDuration(examID)
	writeCreated(w, map[string]any{"id": sec.ID, "title": sec.Title, "order": sec.Order, "description": sec.Description, "durationMins": sec.DurationMins})
}

func (s *Server) syncExamDuration(examID string) {
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", examID).Error; err != nil || exam.TimingMode != models.TimingBoth {
		return
	}
	var sections []models.ExamSection
	s.DB.Where("exam_id = ?", examID).Find(&sections)
	total := 0
	for _, sec := range sections {
		if sec.DurationMins != nil && *sec.DurationMins > 0 {
			total += *sec.DurationMins
		}
	}
	if total > 0 && total != exam.DurationMins {
		s.DB.Model(&models.Exam{}).Where("id = ?", examID).Update("duration_mins", total)
	}
}

func (s *Server) addQuestionsToSection(w http.ResponseWriter, r *http.Request) {
	sectionID := chi.URLParam(r, "sectionId")
	var sec models.ExamSection
	if err := s.DB.First(&sec, "id = ?", sectionID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Section not found")
		return
	}
	var in struct {
		Questions []struct {
			QuestionID string `json:"questionId"`
			Order      int    `json:"order"`
		} `json:"questions"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	ids := make([]string, 0, len(in.Questions))
	for _, q := range in.Questions {
		ids = append(ids, q.QuestionID)
	}
	var count int64
	if len(ids) > 0 {
		s.DB.Model(&models.Question{}).Where("id IN ? AND exam_id = ?", ids, sec.ExamID).Count(&count)
	}
	if int(count) != len(ids) {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "One or more questions do not exist or do not belong to this exam")
		return
	}
	for _, q := range in.Questions {
		link := models.SectionQuestion{ID: newID(), SectionID: sectionID, QuestionID: q.QuestionID, Order: q.Order}
		s.DB.Clauses(clause.OnConflict{DoNothing: true}).Create(&link)
	}
	writeCreated(w, map[string]any{"message": "Questions added to section successfully"})
}

func (s *Server) updateSection(w http.ResponseWriter, r *http.Request) {
	sectionID := chi.URLParam(r, "sectionId")
	var sec models.ExamSection
	if err := s.DB.First(&sec, "id = ?", sectionID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Section not found")
		return
	}
	var in struct {
		Title        *string `json:"title"`
		Order        *int    `json:"order"`
		Description  *string `json:"description"`
		DurationMins *int    `json:"durationMins"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	updates := map[string]any{}
	if in.Title != nil {
		updates["title"] = *in.Title
	}
	if in.Order != nil {
		updates["order"] = *in.Order
	}
	if in.Description != nil {
		updates["description"] = *in.Description
	}
	if in.DurationMins != nil {
		updates["duration_mins"] = *in.DurationMins
	}
	if len(updates) > 0 {
		if err := s.DB.Model(&models.ExamSection{}).Where("id = ?", sectionID).Updates(updates).Error; err != nil {
			dbError(w, err)
			return
		}
	}
	s.syncExamDuration(sec.ExamID)
	s.DB.First(&sec, "id = ?", sectionID)
	writeOK(w, map[string]any{"id": sec.ID, "title": sec.Title, "order": sec.Order, "description": sec.Description, "durationMins": sec.DurationMins})
}

func (s *Server) deleteSection(w http.ResponseWriter, r *http.Request) {
	sectionID := chi.URLParam(r, "sectionId")
	var sec models.ExamSection
	if err := s.DB.First(&sec, "id = ?", sectionID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Section not found")
		return
	}
	var attempts int64
	s.DB.Model(&models.AttemptSection{}).Where("section_id = ?", sectionID).Count(&attempts)
	if attempts > 0 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Cannot delete a section that students have already started. Please delete the parent exam instead if no attempts exist.")
		return
	}
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("section_id = ?", sectionID).Delete(&models.SectionQuestion{}).Error; err != nil {
			return err
		}
		if err := tx.Where("section_id = ?", sectionID).Delete(&models.AttemptSection{}).Error; err != nil {
			return err
		}
		return tx.Delete(&models.ExamSection{}, "id = ?", sectionID).Error
	})
	if err != nil {
		dbError(w, err)
		return
	}
	s.syncExamDuration(sec.ExamID)
	writeOK(w, map[string]any{"message": "Section and all related question links deleted successfully"})
}

func (s *Server) removeQuestionFromSection(w http.ResponseWriter, r *http.Request) {
	res := s.DB.Where("section_id = ? AND question_id = ?", chi.URLParam(r, "sectionId"), chi.URLParam(r, "questionId")).Delete(&models.SectionQuestion{})
	if res.Error != nil {
		dbError(w, res.Error)
		return
	}
	if res.RowsAffected == 0 {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Link between section and question not found")
		return
	}
	writeOK(w, map[string]any{"message": "Question removed from section successfully"})
}
