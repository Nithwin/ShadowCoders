package auth

import (
	"encoding/json"
	"errors"
	"log"
	"log/slog"
	"net/http"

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

func (h *Handler) RegisterUser(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	ctx := r.Context()

	var req CreateUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		log.Println(err)
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}

	// Checking Weather the user already exists in DB
	var existingUser *User
	existingUser, err := h.repo.GetUserByEmail(ctx, req.Email)
	if err == nil && existingUser != nil {
		slog.Error("User already exists")
		w.WriteHeader(http.StatusConflict)
		json.NewEncoder(w).Encode(map[string]string{"error": "User already exists"})
		return
	} else if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		slog.Error("Internal Server Error", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Internal Server Error"})
		return
	}

	// Hash the Password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		slog.Error("Error hashing password", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}

	// Store the User Details in DB
	user := User{
		Email:            req.Email,
		Password:         string(hashedPassword),
		Name:             req.Name,
		RegNo:            req.RegNo,
		Dob:              req.Dob,
		Role:             req.Role,
		RegistrationYear: req.RegistrationYear,
	}

	if err := h.repo.CreateUser(ctx, &user); err != nil {
		slog.Error("Error creating user", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]any{
		"message": "User Created Successfully",
		"user":    user,
	})

}
