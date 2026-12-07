package api

import (
	"encoding/json"
	"fmt"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"backend/internal/models"

	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

func (s *Server) createTemplateFromExam(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", examID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	var in struct {
		Title       string  `json:"title"`
		Description *string `json:"description"`
		IsPublic    bool    `json:"isPublic"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	var sections []models.ExamSection
	s.DB.Where("exam_id = ?", examID).Order("\"order\" ASC").Find(&sections)
	sectionSet := map[string]bool{}
	sectionOut := make([]map[string]any, 0, len(sections))
	for _, sec := range sections {
		var links []models.SectionQuestion
		s.DB.Where("section_id = ?", sec.ID).Order("\"order\" ASC").Find(&links)
		qOut := make([]map[string]any, 0, len(links))
		for _, l := range links {
			sectionSet[l.QuestionID] = true
			var q models.Question
			if err := s.DB.First(&q, "id = ?", l.QuestionID).Error; err == nil {
				qm := toMap(&q)
				qm["order"] = l.Order
				qOut = append(qOut, qm)
			}
		}
		sectionOut = append(sectionOut, map[string]any{
			"title": sec.Title, "order": sec.Order, "description": sec.Description,
			"durationMins": sec.DurationMins, "questions": qOut,
		})
	}
	var questions []models.Question
	s.DB.Where("exam_id = ?", examID).Order("\"order\" ASC").Find(&questions)
	topLevel := make([]map[string]any, 0)
	for _, q := range questions {
		if !sectionSet[q.ID] {
			topLevel = append(topLevel, toMap(&q))
		}
	}
	structure := map[string]any{
		"durationMins": exam.DurationMins, "timingMode": exam.TimingMode, "sectionLockPolicy": exam.SectionLockPolicy,
		"randomizeQuestions": exam.RandomizeQuestions, "negativeMarkPerWrong": exam.NegativeMarkPerWrong,
		"maxAttempts": exam.MaxAttempts, "maxTabSwitches": exam.MaxTabSwitches,
		"allowedLanguages": rawJSON(exam.AllowedLanguages), "questions": topLevel, "sections": sectionOut,
	}
	tpl := models.ExamTemplate{ID: newID(), Title: in.Title, Description: in.Description, IsPublic: in.IsPublic, CreatedBy: userID(r), Structure: jsonValue(structure)}
	if err := s.DB.Create(&tpl).Error; err != nil {
		dbError(w, err)
		return
	}
	writeCreated(w, tpl)
}

func (s *Server) createExamFromTemplate(w http.ResponseWriter, r *http.Request) {
	templateID := chi.URLParam(r, "templateId")
	var tpl models.ExamTemplate
	if err := s.DB.First(&tpl, "id = ?", templateID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Template not found")
		return
	}
	var in struct {
		Title   string `json:"title"`
		StartAt string `json:"startAt"`
		EndAt   string `json:"endAt"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	start, err1 := parseTime(in.StartAt)
	end, err2 := parseTime(in.EndAt)
	if err1 != nil || err2 != nil {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid start/end date-time format")
		return
	}
	var structure struct {
		DurationMins         int              `json:"durationMins"`
		TimingMode           string           `json:"timingMode"`
		SectionLockPolicy    string           `json:"sectionLockPolicy"`
		RandomizeQuestions   bool             `json:"randomizeQuestions"`
		NegativeMarkPerWrong *float64         `json:"negativeMarkPerWrong"`
		MaxAttempts          *int             `json:"maxAttempts"`
		MaxTabSwitches       *int             `json:"maxTabSwitches"`
		AllowedLanguages     json.RawMessage  `json:"allowedLanguages"`
		Questions            []map[string]any `json:"questions"`
		Sections             []struct {
			Title        string           `json:"title"`
			Order        int              `json:"order"`
			Description  *string          `json:"description"`
			DurationMins *int             `json:"durationMins"`
			Questions    []map[string]any `json:"questions"`
		} `json:"sections"`
	}
	_ = json.Unmarshal(tpl.Structure, &structure)

	exam := models.Exam{
		ID: newID(), Title: in.Title, Description: tpl.Description, StartAt: start, EndAt: end,
		DurationMins: structure.DurationMins, TimingMode: orDefault(structure.TimingMode, models.TimingOverall),
		SectionLockPolicy: orDefault(structure.SectionLockPolicy, models.SectionLockNone), RandomizeQuestions: structure.RandomizeQuestions,
		NegativeMarkPerWrong: structure.NegativeMarkPerWrong, MaxAttempts: structure.MaxAttempts, MaxTabSwitches: structure.MaxTabSwitches,
		AllowedLanguages: models.JSON(structure.AllowedLanguages), Status: models.ExamDraft,
	}
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&exam).Error; err != nil {
			return err
		}
		for _, sec := range structure.Sections {
			section := models.ExamSection{ID: newID(), ExamID: exam.ID, Title: sec.Title, Order: sec.Order, Description: sec.Description, DurationMins: sec.DurationMins}
			if err := tx.Create(&section).Error; err != nil {
				return err
			}
			for _, qm := range sec.Questions {
				q := questionFromMap(qm, exam.ID)
				if err := tx.Create(&q).Error; err != nil {
					return err
				}
				link := models.SectionQuestion{ID: newID(), SectionID: section.ID, QuestionID: q.ID, Order: intFromAny(qm["order"])}
				if err := tx.Create(&link).Error; err != nil {
					return err
				}
			}
		}
		for _, qm := range structure.Questions {
			q := questionFromMap(qm, exam.ID)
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
	writeCreated(w, toMap(&exam))
}

func questionFromMap(m map[string]any, examID string) models.Question {
	q := models.Question{
		ID: newID(), ExamID: &examID, Order: intFromAny(m["order"]), Type: strFromAny(m["type"]),
		Points: floatFromAny(m["points"]), Difficulty: orDefault(strFromAny(m["difficulty"]), models.DifficultyMedium),
		Status: orDefault(strFromAny(m["status"]), models.QuestionActive),
		Prompt: strPtrFromAny(m["prompt"]), StarterCode: strPtrFromAny(m["starterCode"]),
		Options: jsonValue(m["options"]), CorrectOptionIDs: jsonValue(m["correctOptionIds"]),
		Testcases: jsonValue(m["testcases"]), LanguageHints: jsonValue(m["languageHints"]),
		Config: jsonValue(m["config"]), Blanks: jsonValue(m["blanks"]), ClozeConfig: jsonValue(m["clozeConfig"]),
		WordLimit: intPtrFromAny(m["wordLimit"]), MaxDurationSec: intPtrFromAny(m["maxDurationSec"]),
		MediaAssetID: strPtrFromAny(m["mediaAssetId"]), PassageAssetID: strPtrFromAny(m["passageAssetId"]),
		Language: strPtrFromAny(m["language"]),
	}
	return q
}

func intFromAny(v any) int {
	if f, ok := v.(float64); ok {
		return int(f)
	}
	return 0
}
func floatFromAny(v any) float64 {
	if f, ok := v.(float64); ok {
		return f
	}
	return 0
}
func strFromAny(v any) string {
	if s, ok := v.(string); ok {
		return s
	}
	return ""
}
func strPtrFromAny(v any) *string {
	if s, ok := v.(string); ok && s != "" {
		return &s
	}
	return nil
}
func intPtrFromAny(v any) *int {
	if f, ok := v.(float64); ok {
		i := int(f)
		return &i
	}
	return nil
}

func (s *Server) listTemplates(w http.ResponseWriter, r *http.Request) {
	page, pageSize := pageParams(r)
	isPublic := r.URL.Query().Get("isPublic") == "true"
	q := s.DB.Model(&models.ExamTemplate{}).Where("created_by = ?", userID(r))
	if isPublic {
		q = s.DB.Model(&models.ExamTemplate{}).Where("created_by = ? OR is_public = ?", userID(r), true)
	}
	if search := strings.TrimSpace(r.URL.Query().Get("q")); search != "" {
		q = q.Where("title ILIKE ? OR description ILIKE ?", "%"+search+"%", "%"+search+"%")
	}
	var total int64
	q.Count(&total)
	var templates []models.ExamTemplate
	q.Order("created_at DESC").Offset((page - 1) * pageSize).Limit(pageSize).Find(&templates)
	rows := make([]map[string]any, 0, len(templates))
	for _, t := range templates {
		m := toMap(&t)
		var u models.User
		if err := s.DB.First(&u, "id = ?", t.CreatedBy).Error; err == nil {
			name := u.Email
			if u.Name != nil {
				name = *u.Name
			}
			m["creator"] = map[string]any{"id": u.ID, "name": name, "email": u.Email}
		}
		rows = append(rows, m)
	}
	writeOK(w, map[string]any{"templates": rows, "totalCount": total})
}

func (s *Server) getTemplate(w http.ResponseWriter, r *http.Request) {
	var tpl models.ExamTemplate
	if err := s.DB.First(&tpl, "id = ?", chi.URLParam(r, "templateId")).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Template not found")
		return
	}
	m := toMap(&tpl)
	var u models.User
	if err := s.DB.First(&u, "id = ?", tpl.CreatedBy).Error; err == nil {
		name := u.Email
		if u.Name != nil {
			name = *u.Name
		}
		m["creator"] = map[string]any{"id": u.ID, "name": name, "email": u.Email}
	}
	writeOK(w, m)
}

func (s *Server) deleteTemplate(w http.ResponseWriter, r *http.Request) {
	var tpl models.ExamTemplate
	if err := s.DB.First(&tpl, "id = ?", chi.URLParam(r, "templateId")).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Template not found")
		return
	}
	if tpl.CreatedBy != userID(r) {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "You can only delete your own templates")
		return
	}
	if err := s.DB.Delete(&models.ExamTemplate{}, "id = ?", tpl.ID).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"message": "Template deleted successfully"})
}

func (s *Server) createAdminAsset(w http.ResponseWriter, r *http.Request) {
	s.createAsset(w, r, false)
}

func (s *Server) createStudentAsset(w http.ResponseWriter, r *http.Request) {
	s.createAsset(w, r, true)
}

func (s *Server) createAsset(w http.ResponseWriter, r *http.Request, studentOnly bool) {
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "No file was uploaded")
		return
	}
	file, header, err := r.FormFile("assetFile")
	if err != nil {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "No file was uploaded")
		return
	}
	defer file.Close()
	kind := r.FormValue("kind")
	if kind == "" {
		kind = "FILE"
	}
	if studentOnly && kind != "AUDIO" {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Students can only upload audio files")
		return
	}
	url, err := saveUpload(s.Cfg.UploadsDir, file, header)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to store file")
		return
	}
	asset := models.Asset{
		ID: newID(), Kind: kind, URL: url,
		Meta: jsonValue(map[string]any{"originalName": header.Filename, "mimeType": header.Header.Get("Content-Type"), "sizeInBytes": header.Size, "storedAt": time.Now()}),
	}
	if err := s.DB.Create(&asset).Error; err != nil {
		dbError(w, err)
		return
	}
	writeCreated(w, asset)
}

func saveUpload(base string, file multipart.File, header *multipart.FileHeader) (string, error) {
	now := time.Now()
	dir := filepath.Join(base, fmt.Sprintf("%d", now.Year()), fmt.Sprintf("%02d", int(now.Month())))
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	ext := filepath.Ext(header.Filename)
	name := fmt.Sprintf("%s-%d%s", strings.TrimSuffix(filepath.Base(header.Filename), ext), now.UnixNano(), ext)
	path := filepath.Join(dir, name)
	out, err := os.Create(path)
	if err != nil {
		return "", err
	}
	defer out.Close()
	if _, err := out.ReadFrom(file); err != nil {
		return "", err
	}
	return fmt.Sprintf("/uploads/%d/%02d/%s", now.Year(), int(now.Month()), name), nil
}
