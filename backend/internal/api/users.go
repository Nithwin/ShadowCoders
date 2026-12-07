package api

import (
	"net/http"
	"strings"

	"backend/internal/models"

	"github.com/go-chi/chi/v5"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

func (s *Server) listUsers(w http.ResponseWriter, r *http.Request) {
	q := s.DB.Model(&models.User{})
	if v := r.URL.Query().Get("role"); v != "" {
		q = q.Where("role = ?", v)
	}
	if v := r.URL.Query().Get("department"); v != "" {
		q = q.Where("department ILIKE ?", "%"+v+"%")
	}
	if v := r.URL.Query().Get("year"); v != "" {
		q = q.Where("year = ?", v)
	}
	sortBy := r.URL.Query().Get("sortBy")
	allowed := map[string]bool{"createdAt": true, "name": true, "email": true, "role": true, "year": true, "department": true, "points": true}
	if !allowed[sortBy] {
		sortBy = "createdAt"
	}
	col := map[string]string{"createdAt": "created_at"}[sortBy]
	if col == "" {
		col = sortBy
	}
	order := "DESC"
	if strings.EqualFold(r.URL.Query().Get("sortOrder"), "asc") {
		order = "ASC"
	}
	var users []models.User
	if err := q.Order(col + " " + order).Find(&users).Error; err != nil {
		dbError(w, err)
		return
	}
	out := make([]map[string]any, 0, len(users))
	for i := range users {
		out = append(out, userMap(&users[i]))
	}
	writeOK(w, out)
}

func (s *Server) getUser(w http.ResponseWriter, r *http.Request) {
	var u models.User
	if err := s.DB.First(&u, "id = ?", chi.URLParam(r, "id")).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "User not found")
		return
	}
	writeOK(w, userMap(&u))
}

func (s *Server) createUser(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email      string  `json:"email"`
		Password   string  `json:"password"`
		Name       *string `json:"name"`
		Role       string  `json:"role"`
		RegNo      *string `json:"reg_no"`
		Department *string `json:"department"`
		Section    *string `json:"section"`
		Year       *int    `json:"year"`
	}
	if !decodeJSON(w, r, &req) {
		return
	}
	email := trimLower(req.Email)
	if email == "" || req.Password == "" {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Email and password are required")
		return
	}
	var count int64
	s.DB.Model(&models.User{}).Where("email = ?", email).Count(&count)
	if count > 0 {
		writeError(w, http.StatusConflict, "DUPLICATE_RESOURCE", "Email already exists")
		return
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	hashStr := string(hash)
	u := models.User{
		ID: newID(), Email: email, Password: &hashStr, Role: req.Role,
		Name: req.Name, RegNo: req.RegNo, Department: req.Department, Section: req.Section, Year: req.Year,
	}
	if u.Role == "" {
		u.Role = models.RoleStudent
	}
	if err := s.DB.Create(&u).Error; err != nil {
		dbError(w, err)
		return
	}
	writeCreated(w, userMap(&u))
}

func (s *Server) updateUser(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var u models.User
	if err := s.DB.First(&u, "id = ?", id).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "User not found")
		return
	}
	var req map[string]any
	if !decodeJSON(w, r, &req) {
		return
	}
	updates := map[string]any{}
	for _, k := range []string{"name", "role", "department", "section", "year", "pictureUrl", "leetcodeId", "reg_no", "points"} {
		if v, ok := req[k]; ok {
			col := map[string]string{"pictureUrl": "picture_url", "leetcodeId": "leetcode_id", "reg_no": "reg_no"}[k]
			if col == "" {
				col = k
			}
			updates[col] = v
		}
	}
	if pw, ok := req["password"].(string); ok && pw != "" {
		hash, _ := bcrypt.GenerateFromPassword([]byte(pw), bcrypt.DefaultCost)
		updates["password"] = string(hash)
	}
	if gh, ok := req["githubUrl"]; ok {
		updates["settings"] = mergeSettings(u.Settings, map[string]any{"githubUrl": gh})
	}
	if len(updates) > 0 {
		if err := s.DB.Model(&models.User{}).Where("id = ?", id).Updates(updates).Error; err != nil {
			dbError(w, err)
			return
		}
	}
	var updated models.User
	if err := s.DB.First(&updated, "id = ?", id).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, userMap(&updated))
}

func (s *Server) deleteUser(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		var attemptIDs []string
		tx.Model(&models.Attempt{}).Where("student_id = ?", id).Pluck("id", &attemptIDs)
		var responseIDs []string
		if len(attemptIDs) > 0 {
			tx.Model(&models.Response{}).Where("attempt_id IN ?", attemptIDs).Pluck("id", &responseIDs)
		}
		if len(responseIDs) > 0 {
			tx.Where("response_id IN ?", responseIDs).Delete(&models.GradingJob{})
			tx.Where("response_id IN ?", responseIDs).Delete(&models.Evaluation{})
			tx.Where("response_id IN ?", responseIDs).Delete(&models.ResponseArtifact{})
			tx.Where("attempt_id IN ?", attemptIDs).Delete(&models.Response{})
		}
		if len(attemptIDs) > 0 {
			tx.Where("attempt_id IN ?", attemptIDs).Delete(&models.AttemptSection{})
			tx.Where("attempt_id IN ?", attemptIDs).Delete(&models.ProctoringEvent{})
			tx.Where("student_id = ?", id).Delete(&models.Attempt{})
		}
		tx.Where("student_id = ?", id).Delete(&models.QuestionReport{})
		tx.Where("user_id = ?", id).Delete(&models.RefreshToken{})
		tx.Where("user_id = ?", id).Delete(&models.Notification{})
		tx.Where("user_id = ?", id).Delete(&models.PointsHistory{})
		return tx.Delete(&models.User{}, "id = ?", id).Error
	})
	if err != nil {
		dbError(w, err)
		return
	}
	writeMessage(w, http.StatusOK, "User deleted successfully")
}

func (s *Server) getUserPicture(w http.ResponseWriter, r *http.Request) {
	var u models.User
	if err := s.DB.Select("picture_data", "picture_mime_type").First(&u, "id = ?", chi.URLParam(r, "id")).Error; err != nil || len(u.PictureData) == 0 {
		http.Error(w, "Not found", http.StatusNotFound)
		return
	}
	mime := "image/jpeg"
	if u.PictureMimeType != nil && *u.PictureMimeType != "" {
		mime = *u.PictureMimeType
	}
	w.Header().Set("Content-Type", mime)
	_, _ = w.Write(u.PictureData)
}

func (s *Server) getSettings(w http.ResponseWriter, r *http.Request) {
	u, ok := s.currentUser(w, r)
	if !ok {
		return
	}
	if u.Settings.IsEmpty() {
		writeOK(w, map[string]any{})
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(u.Settings)
}

func (s *Server) updateSettings(w http.ResponseWriter, r *http.Request) {
	u, ok := s.currentUser(w, r)
	if !ok {
		return
	}
	var incoming map[string]any
	if !decodeJSON(w, r, &incoming) {
		return
	}
	merged := mergeSettings(u.Settings, incoming)
	if err := s.DB.Model(&models.User{}).Where("id = ?", u.ID).Update("settings", merged).Error; err != nil {
		dbError(w, err)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(merged)
}

func (s *Server) listNotifications(w http.ResponseWriter, r *http.Request) {
	var items []models.Notification
	if err := s.DB.Where("user_id = ?", userID(r)).Order("created_at DESC").Find(&items).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, items)
}

func (s *Server) markNotificationRead(w http.ResponseWriter, r *http.Request) {
	if err := s.DB.Model(&models.Notification{}).
		Where("id = ? AND user_id = ?", chi.URLParam(r, "id"), userID(r)).
		Update("is_read", true).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"success": true})
}

func (s *Server) markAllNotificationsRead(w http.ResponseWriter, r *http.Request) {
	if err := s.DB.Model(&models.Notification{}).Where("user_id = ?", userID(r)).Update("is_read", true).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"success": true})
}
