package auth

import (
	"backend/pkg/jwt"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/mail"
	"strconv"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type Handler struct {
	repo *Repo
}

func NewAuthHandler(db *gorm.DB) *Handler {
	repo := NewRepo(db)

	return &Handler{repo: repo}
}

func parseDateOfBirth(dobStr string) (*string, error) {
	dobStr = strings.TrimSpace(dobStr)
	if dobStr == "" {
		return nil, nil
	}

	formats := []string{
		"2006-01-02",
		"02/01/2006",
		"02-01-2006",
		"2006/01/02",
	}

	for _, layout := range formats {
		if t, err := time.Parse(layout, dobStr); err == nil {
			formatted := t.Format("2006-01-02")
			return &formatted, nil
		}
	}
	return nil, errors.New("invalid date format for dob, expected YYYY-MM-DD or DD/MM/YYYY")
}

func (h *Handler) RegisterUser(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	ctx := r.Context()

	var req CreateUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		slog.Error("Failed to decode request body", "error", err)
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid request payload"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	if email == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Email is required"})
		return
	}
	if _, err := mail.ParseAddress(email); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid email format"})
		return
	}

	year := req.RegistrationYear
	if year < 2000 || year > (time.Now().Year()+1) {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid registration year"})
		return
	}

	name := strings.TrimSpace(req.Name)
	if name == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Name is required"})
		return
	}

	if len(req.Password) < 6 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Password must be at least 6 characters"})
		return
	}

	role := strings.TrimSpace(req.Role)
	if role == "" {
		role = "Student"
	} else if role != "Student" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Only student registration is allowed"})
		return
	}

	var regNo *string
	trimmedRegNo := strings.TrimSpace(req.RegNo)
	if trimmedRegNo != "" {
		regNo = &trimmedRegNo
	}

	dob, err := parseDateOfBirth(req.Dob)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}

	if dob != nil {
		dobYear, _ := strconv.Atoi((*dob)[0:4])
		if dobYear < 1900 || dobYear > (time.Now().Year()-17) {
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{"error": "Invalid date of birth"})
			return
		}
	}

	// Checking whether the user already exists by email in DB
	existingUser, err := h.repo.GetUserByEmail(ctx, email)
	if err == nil && existingUser != nil {
		slog.Warn("User already exists", "email", email)
		w.WriteHeader(http.StatusConflict)
		json.NewEncoder(w).Encode(map[string]string{"error": "User with this email already exists"})
		return
	} else if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		slog.Error("Database error checking user existence", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Internal server error"})
		return
	}

	// Checking whether the user already exists by regNo in DB
	existingUser, err = h.repo.GetUserByRegisterNumber(ctx, req.RegNo)
	if err == nil && existingUser != nil {
		slog.Warn("User already exists", "reg_no", req.RegNo)
		w.WriteHeader(http.StatusConflict)
		json.NewEncoder(w).Encode(map[string]string{"error": "User with this registration number already exists"})
		return
	}

	// Hash the Password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		slog.Error("Error hashing password", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Internal server error"})
		return
	}

	// Store the User Details in DB
	user := User{
		Email:            email,
		Password:         string(hashedPassword),
		Name:             name,
		RegNo:            regNo,
		Dob:              dob,
		Role:             role,
		RegistrationYear: req.RegistrationYear,
	}

	if err := h.repo.CreateUser(ctx, &user); err != nil {
		slog.Error("Error creating user", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to create user"})
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]any{
		"message": "User Created Successfully",
		"user":    user,
	})
}

func (h *Handler) LoginUser(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	// Decode the request body
	var User LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&User); err != nil {
		slog.Error("Failed to decode request body", "error", err)
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid request payload"})
		return
	}

	// Validate the email and password
	email := strings.ToLower(strings.TrimSpace(User.Email))
	if email == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Email is required"})
		return
	}
	if _, err := mail.ParseAddress(email); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid email format"})
		return
	}
	if User.Password == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Password is required"})
		return
	}

	// Check if the user exists in the database
	user, err := h.repo.GetUserByEmail(r.Context(), email)
	if (err != nil && !errors.Is(err, gorm.ErrRecordNotFound)) || user == nil {
		slog.Error("Error checking user existence", "error", err)
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "User not found"})
		return
	}

	// Validate the password
	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(User.Password)); err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid credentials"})
		return
	}

	// Generate Access Token
	accessToken, err := jwt.GenerateAccessToken(user.ID, user.Role)
	if err != nil {
		slog.Error("Error generating access token", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Internal server error"})
		return
	}

	// Generate Refresh Token
	refreshTokenStr, err := jwt.GenerateRefreshToken()
	if err != nil {
		slog.Error("Error generating refresh token", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Internal server error"})
		return
	}

	refreshToken := &RefreshToken{
		UserID:    user.ID,
		Token:     refreshTokenStr,
		ExpiresAt: time.Now().Add(time.Hour * 24 * 7),
		CreatedAt: time.Now(),
	}

	// Store the Refresh Token in the database
	if err := h.repo.CreateRefreshToken(r.Context(), refreshToken); err != nil {
		slog.Error("Error creating refresh token", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Internal server error"})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]any{
		"message":       "Login successful",
		"refresh_token": refreshToken,
		"access_token":  accessToken,
	})
}

func (h *Handler) RefreshToken(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	ctx := r.Context()

	var req RefreshTokenRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		slog.Error("Failed to decode request body", "error", err)
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid request payload"})
		return
	}

	trimmedToken := strings.TrimSpace(req.RefreshToken)
	if trimmedToken == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Refresh token is required"})
		return
	}

	storedToken, err := h.repo.GetRefreshToken(ctx, trimmedToken)
	if err != nil {
		slog.Error("Error getting refresh token", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Internal server error"})
		return
	}

	if time.Now().After(storedToken.ExpiresAt) {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "Refresh token has expired"})
		return
	}

	user, err := h.repo.GetUserByID(ctx, storedToken.ID)
	if err != nil {
		slog.Error("Error getting user", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Internal server error"})
		return
	}

	newAccessToken, err := jwt.GenerateAccessToken(user.ID, user.Role)
	if err != nil {
		slog.Error("Error generating access token", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Internal server error"})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]any{
		"message":      "Token refreshed successfully",
		"access_token": newAccessToken,
	})
}
