package api

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"backend/internal/models"
	"backend/pkg/jwt"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (s *Server) register(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
		Name     string `json:"name"`
		RegNo    string `json:"regNo"`
	}
	if !decodeJSON(w, r, &req) {
		return
	}
	req.Email = trimLower(req.Email)
	if req.Email == "" || req.Password == "" {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Email and password are required")
		return
	}

	var count int64
	s.DB.Model(&models.User{}).Where("email = ?", req.Email).Count(&count)
	if count > 0 {
		writeError(w, http.StatusConflict, "DUPLICATE_RESOURCE", "User already exists")
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to hash password")
		return
	}
	hashStr := string(hash)
	u := models.User{ID: newID(), Email: req.Email, Password: &hashStr, Role: models.RoleStudent}
	if req.Name != "" {
		u.Name = &req.Name
	}
	if req.RegNo != "" {
		u.RegNo = &req.RegNo
	}
	if err := s.DB.Create(&u).Error; err != nil {
		writeError(w, http.StatusConflict, "DUPLICATE_RESOURCE", "User already exists")
		return
	}
	writeCreated(w, userMap(&u))
}

func (s *Server) login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if !decodeJSON(w, r, &req) {
		return
	}
	email := trimLower(req.Email)
	if email == "" || req.Password == "" {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Email and password are required")
		return
	}

	var u models.User
	if err := s.DB.Where("email = ?", email).First(&u).Error; err != nil || u.Password == nil {
		writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Invalid email or password")
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(*u.Password), []byte(req.Password)) != nil {
		writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Invalid email or password")
		return
	}

	access, err := jwt.GenerateAccessToken(u.ID, u.Role)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to generate access token")
		return
	}
	raw, tokenID, expiresAt, err := jwt.GenerateRefreshToken(u.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to generate refresh token")
		return
	}
	rt := models.RefreshToken{ID: newID(), UserID: u.ID, TokenHash: hashRefreshToken(raw), TokenID: tokenID, ExpiresAt: expiresAt}
	if err := s.DB.Create(&rt).Error; err != nil {
		writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Could not save refresh token")
		return
	}
	setRefreshCookie(w, r, raw)
	writeOK(w, map[string]any{"accessToken": access})
}

func (s *Server) refresh(w http.ResponseWriter, r *http.Request) {
	raw := refreshCookie(r)
	if raw == "" {
		writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Refresh token not found")
		return
	}
	claims, err := jwt.ParseRefreshToken(raw)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Invalid or expired refresh token")
		return
	}

	var rt models.RefreshToken
	if err := s.DB.Where("token_id = ?", claims.TokenID).First(&rt).Error; err != nil {
		writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Invalid or expired refresh token")
		return
	}
	if rt.TokenHash != hashRefreshToken(raw) || rt.ExpiresAt.Before(time.Now()) {
		_ = s.DB.Delete(&rt).Error
		writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Invalid or expired refresh token")
		return
	}

	var u models.User
	if err := s.DB.First(&u, "id = ?", rt.UserID).Error; err != nil {
		writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "User not found")
		return
	}
	access, err := jwt.GenerateAccessToken(u.ID, u.Role)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to generate access token")
		return
	}
	writeOK(w, map[string]any{"accessToken": access})
}

func (s *Server) logout(w http.ResponseWriter, r *http.Request) {
	if raw := refreshCookie(r); raw != "" {
		if claims, err := jwt.ParseRefreshToken(raw); err == nil {
			_ = s.DB.Where("token_id = ?", claims.TokenID).Delete(&models.RefreshToken{}).Error
		}
	}
	http.SetCookie(w, &http.Cookie{Name: "refreshToken", Value: "", Path: "/", MaxAge: -1, HttpOnly: true})
	writeMessage(w, http.StatusOK, "Logged out successfully")
}

func (s *Server) me(w http.ResponseWriter, r *http.Request) {
	u, ok := s.currentUser(w, r)
	if !ok {
		return
	}
	writeOK(w, userMap(u))
}

func (s *Server) updateMe(w http.ResponseWriter, r *http.Request) {
	u, ok := s.currentUser(w, r)
	if !ok {
		return
	}
	var req struct {
		Name       *string `json:"name"`
		Year       *int    `json:"year"`
		Department *string `json:"department"`
		Section    *string `json:"section"`
		PictureURL *string `json:"pictureUrl"`
		LeetcodeID *string `json:"leetcodeId"`
		GithubURL  *string `json:"githubUrl"`
	}
	if !decodeJSON(w, r, &req) {
		return
	}
	updates := map[string]any{}
	if req.Name != nil {
		updates["name"] = *req.Name
	}
	if req.Year != nil {
		updates["year"] = *req.Year
	}
	if req.Department != nil {
		updates["department"] = *req.Department
	}
	if req.Section != nil {
		updates["section"] = *req.Section
	}
	if req.PictureURL != nil {
		updates["picture_url"] = *req.PictureURL
	}
	if req.LeetcodeID != nil {
		updates["leetcode_id"] = *req.LeetcodeID
	}
	if req.GithubURL != nil {
		updates["settings"] = mergeSettings(u.Settings, map[string]any{"githubUrl": strings.TrimSpace(*req.GithubURL)})
	}
	if len(updates) > 0 {
		if err := s.DB.Model(&models.User{}).Where("id = ?", u.ID).Updates(updates).Error; err != nil {
			dbError(w, err)
			return
		}
	}
	var updated models.User
	if err := s.DB.First(&updated, "id = ?", u.ID).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, userMap(&updated))
}

func (s *Server) changePassword(w http.ResponseWriter, r *http.Request) {
	u, ok := s.currentUser(w, r)
	if !ok {
		return
	}
	var req struct {
		CurrentPassword string `json:"currentPassword"`
		NewPassword     string `json:"newPassword"`
	}
	if !decodeJSON(w, r, &req) {
		return
	}
	if len(req.NewPassword) < 6 || len(req.NewPassword) > 128 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "New password must be between 6 and 128 characters")
		return
	}
	if u.Password == nil || bcrypt.CompareHashAndPassword([]byte(*u.Password), []byte(req.CurrentPassword)) != nil {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid current password")
		return
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	hashStr := string(hash)
	if err := s.DB.Model(&models.User{}).Where("id = ?", u.ID).Update("password", hashStr).Error; err != nil {
		dbError(w, err)
		return
	}
	writeMessage(w, http.StatusOK, "Password updated successfully")
}

func (s *Server) uploadProfilePicture(w http.ResponseWriter, r *http.Request) {
	u, ok := s.currentUser(w, r)
	if !ok {
		return
	}
	if err := r.ParseMultipartForm(5 << 20); err != nil {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "No file uploaded")
		return
	}
	file, header, err := r.FormFile("picture")
	if err != nil {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "No file uploaded")
		return
	}
	defer file.Close()
	data := make([]byte, header.Size)
	if _, err := file.Read(data); err != nil {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Could not read file")
		return
	}
	mime := header.Header.Get("Content-Type")
	pictureURL := "/api/users/" + u.ID + "/picture"
	if err := s.DB.Model(&models.User{}).Where("id = ?", u.ID).
		Updates(map[string]any{"picture_data": data, "picture_mime_type": mime, "picture_url": pictureURL}).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"pictureUrl": pictureURL})
}

func (s *Server) currentUser(w http.ResponseWriter, r *http.Request) (*models.User, bool) {
	id := userID(r)
	var u models.User
	if err := s.DB.First(&u, "id = ?", id).Error; err != nil {
		writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "User not found")
		return nil, false
	}
	return &u, true
}

func setRefreshCookie(w http.ResponseWriter, r *http.Request, value string) {
	http.SetCookie(w, &http.Cookie{
		Name:     "refreshToken",
		Value:    value,
		Path:     "/",
		MaxAge:   7 * 24 * 60 * 60,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   r.TLS != nil,
	})
}

func refreshCookie(r *http.Request) string {
	if c, err := r.Cookie("refreshToken"); err == nil {
		return c.Value
	}
	if c, err := r.Cookie("refresh_token"); err == nil {
		return c.Value
	}
	return ""
}

func userMap(u *models.User) map[string]any {
	b, _ := json.Marshal(u)
	var m map[string]any
	_ = json.Unmarshal(b, &m)
	m["githubUrl"] = githubFromSettings(u.Settings)
	return m
}

func githubFromSettings(j models.JSON) any {
	if j.IsEmpty() {
		return nil
	}
	var m map[string]any
	if err := json.Unmarshal(j, &m); err != nil {
		return nil
	}
	if v, ok := m["githubUrl"].(string); ok && strings.TrimSpace(v) != "" {
		return strings.TrimSpace(v)
	}
	return nil
}

func mergeSettings(existing models.JSON, updates map[string]any) models.JSON {
	m := map[string]any{}
	if !existing.IsEmpty() {
		_ = json.Unmarshal(existing, &m)
	}
	for k, v := range updates {
		m[k] = v
	}
	return jsonValue(m)
}

var _ = gorm.ErrRecordNotFound

func hashRefreshToken(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}
