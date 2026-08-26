package auth

import (
	"encoding/json"
	"log"
	"net/http"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type AuthHandler struct {
	repo *Repo
}

func NewAuthHandler(db *gorm.DB) *AuthHandler {
	repo := NewRepo(db)

	return &AuthHandler{repo: repo}
}

func (h *AuthHandler) RegisterUser(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	var req User
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		log.Println(err)
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}

	// Checking Weather the user is already exists in DB
	var existingUser *User
	existingUser, err := h.repo.GetUserByEmail(req.Email)
	if existingUser != nil || err == nil {
		log.Println(err)
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "User already exists"})
		return
	}

	// Hash the Password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		log.Println(err)
		w.WriteHeader(http.StatusBadRequest)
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

	if err := h.repo.CreateUser(&user); err != nil {
		log.Println(err)
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]any{
		"message": "User Created Successfully",
		"user":    user,
	})

}
