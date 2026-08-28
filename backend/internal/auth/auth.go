package auth

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/mail"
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
	} else if role != "Student" && role != "Staff" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid role specified for registration"})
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

	// Checking whether the user already exists in DB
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
