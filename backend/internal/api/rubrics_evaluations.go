package api

import (
	"net/http"
	"strings"

	"backend/internal/models"

	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

func (s *Server) listRubrics(w http.ResponseWriter, r *http.Request) {
	page, pageSize := pageParams(r)
	q := s.DB.Model(&models.Rubric{})
	if search := strings.TrimSpace(r.URL.Query().Get("q")); search != "" {
		q = q.Where("name ILIKE ?", "%"+search+"%")
	}
	var total int64
	q.Count(&total)
	var rubrics []models.Rubric
	q.Order("created_at DESC").Offset((page - 1) * pageSize).Limit(pageSize).Find(&rubrics)
	data := make([]map[string]any, 0, len(rubrics))
	for _, rb := range rubrics {
		data = append(data, s.rubricMap(&rb))
	}
	totalPages := int((total + int64(pageSize) - 1) / int64(pageSize))
	if totalPages < 1 {
		totalPages = 1
	}
	writeOK(w, map[string]any{"data": data, "meta": map[string]any{"page": page, "pageSize": pageSize, "totalCount": total, "totalPages": totalPages}})
}

func (s *Server) rubricMap(rb *models.Rubric) map[string]any {
	m := toMap(rb)
	var questions, evaluations int64
	s.DB.Model(&models.Question{}).Where("rubric_id = ?", rb.ID).Count(&questions)
	s.DB.Model(&models.Evaluation{}).Where("rubric_id = ?", rb.ID).Count(&evaluations)
	m["_count"] = map[string]int64{"questions": questions, "evaluations": evaluations}
	return m
}

func (s *Server) getRubric(w http.ResponseWriter, r *http.Request) {
	var rb models.Rubric
	if err := s.DB.First(&rb, "id = ?", chi.URLParam(r, "rubricId")).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Rubric not found")
		return
	}
	writeOK(w, s.rubricMap(&rb))
}

func (s *Server) createRubric(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name     string `json:"name"`
		Criteria any    `json:"criteria"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if len(in.Name) < 3 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Rubric name must be at least 3 characters")
		return
	}
	rb := models.Rubric{ID: newID(), Name: in.Name, Criteria: jsonValue(in.Criteria), CreatedBy: ptrString(userID(r))}
	if err := s.DB.Create(&rb).Error; err != nil {
		dbError(w, err)
		return
	}
	writeCreated(w, rb)
}

func (s *Server) updateRubric(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "rubricId")
	var rb models.Rubric
	if err := s.DB.First(&rb, "id = ?", id).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Rubric not found")
		return
	}
	var in map[string]any
	if !decodeJSON(w, r, &in) {
		return
	}
	updates := map[string]any{}
	if v, ok := in["name"].(string); ok {
		updates["name"] = v
	}
	if v, ok := in["criteria"]; ok {
		updates["criteria"] = jsonValue(v)
	}
	if len(updates) > 0 {
		s.DB.Model(&models.Rubric{}).Where("id = ?", id).Updates(updates)
	}
	s.DB.First(&rb, "id = ?", id)
	writeOK(w, rb)
}

func (s *Server) deleteRubric(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "rubricId")
	var rb models.Rubric
	if err := s.DB.First(&rb, "id = ?", id).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Rubric not found")
		return
	}
	var questions, evaluations int64
	s.DB.Model(&models.Question{}).Where("rubric_id = ?", id).Count(&questions)
	s.DB.Model(&models.Evaluation{}).Where("rubric_id = ?", id).Count(&evaluations)
	if questions > 0 || evaluations > 0 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Cannot delete rubric that is being used by questions or evaluations")
		return
	}
	if err := s.DB.Delete(&models.Rubric{}, "id = ?", id).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"message": "Rubric deleted successfully"})
}

func ptrString(s string) *string { return &s }

func (s *Server) createEvaluation(w http.ResponseWriter, r *http.Request) {
	responseID := chi.URLParam(r, "responseId")
	var in struct {
		Kind      string         `json:"kind"`
		Score     float64        `json:"score"`
		Comments  *string        `json:"comments"`
		Breakdown map[string]any `json:"breakdown"`
		IsFinal   *bool          `json:"isFinal"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	var resp models.Response
	if err := s.DB.First(&resp, "id = ?", responseID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Response not found")
		return
	}
	isFinal := true
	if in.IsFinal != nil {
		isFinal = *in.IsFinal
	}
	kind := in.Kind
	if kind == "" {
		kind = "MANUAL"
	}
	eval := models.Evaluation{
		ID: newID(), ResponseID: responseID, Kind: kind, AssessorID: ptrString(userID(r)), Score: &in.Score,
		Breakdown: jsonValue(in.Breakdown), Comments: in.Comments, IsFinal: isFinal,
	}
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&eval).Error; err != nil {
			return err
		}
		if isFinal {
			verdict := "FAIL"
			if in.Score > 0 {
				verdict = "PASS"
			}
			if err := tx.Model(&models.Response{}).Where("id = ?", responseID).Updates(map[string]any{
				"earned_points": in.Score, "feedback": in.Comments, "grading_mode": "MANUAL", "verdict": verdict,
			}).Error; err != nil {
				return err
			}
			var total float64
			tx.Model(&models.Response{}).Where("attempt_id = ?", resp.AttemptID).Select("COALESCE(SUM(earned_points),0)").Scan(&total)
			if err := tx.Model(&models.Attempt{}).Where("id = ?", resp.AttemptID).Update("score", total).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		dbError(w, err)
		return
	}
	writeCreated(w, eval)
}
