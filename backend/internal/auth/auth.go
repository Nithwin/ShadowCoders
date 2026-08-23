package auth

import (
	"backend/pkg/jwt"
	"encoding/json"
	"net/http"
	"time"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// AuthHandler
type AuthHandler struct {
	DB *gorm.DB
}

func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	// 1. Decoding Incoming Request to Go Struct
	var req RegisterRequest
	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "Invalid email or password input"})
		return
	}

	// 2. Check if the User Already Exist
	var existingUser User
	err = h.DB.Where("email = ?", req.Email).First(&existingUser).Error
	if err == nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "User already exists"})
		return
	}

	// 3. Hash the Password using bcrypt
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "Failed to hash password"})
		return
	}

	// 4. Create new User struct with hashed password
	newUser := User{
		Email:    req.Email,
		Password: string(hashedPassword),
		Name:     req.Name,
		Role:     "STUDENT",
		RegNo:    req.RegNo,
	}

	// 5. Save the User to DB
	err = h.DB.Create(&newUser).Error
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "Failed to create user"})
		return
	}

	// 6. Return Success response (201) created
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]any{
		"message": "User created successfully",
		"user":    newUser,
	})
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	// 1. Decode Login Request
	var req LoginRequest
	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "Invalid email or password input"})
		return
	}

	// 2. Check weather the user exist or not
	var user User
	err = h.DB.Where("email = ?", req.Email).First(&user).Error
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "User does not exist"})
		return
	}

	// 3. Compare the Request password with our stored user password
	err = bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password))
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "Invalid email or password input"})
		return
	}

	// Generate 15-minute Access Token
	accessToken, err := jwt.GenerateAccessToken(user.ID, user.Role)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "Failed to generate access token"})
		return
	}

	// Generate Refresh token 7-Day
	refreshTokenStr, err := jwt.GenerateRefreshToken()
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "Failed to generate refresh token"})
		return
	}

	refreshToken := RefreshToken{
		UserID:    user.ID,
		Token:     refreshTokenStr,
		ExpiresAt: time.Now().Add(7 * 24 * time.Hour),
	}
	h.DB.Create(&refreshToken)

	http.SetCookie(w, &http.Cookie{
		Name:     "refresh_token",
		Value:    refreshTokenStr,
		Path:     "/",
		Expires:  time.Now().Add(7 * 24 * time.Hour),
		HttpOnly: true, // 🔒 Prevents JavaScript XSS theft!
		SameSite: http.SameSiteLaxMode,
		Secure:   false,
	})

	w.WriteHeader(http.StatusOK)

	json.NewEncoder(w).Encode(map[string]any{
		"access_token": accessToken,
		"accessToken":  accessToken,
		"user":         ToUserResponse(user),
	})
}

func (h *AuthHandler) Refresh(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	// 1. Read refresh_token from the http header
	cookie, err := r.Cookie("refresh_token")
	if err != nil {
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]any{"accessToken": nil, "message": "No refresh token cookie found"})
		return
	}

	// 2. Check if Refresh token exist in postgres and is not expired
	var refreshToken RefreshToken
	err = h.DB.Where("token = ?", cookie.Value).First(&refreshToken).Error
	if err != nil {
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]any{"accessToken": nil, "message": "Refresh token expired or invalid"})
		return
	}

	// 3. Find User details
	var user User
	err = h.DB.Where("id = ?", refreshToken.UserID).First(&user).Error
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "User does not exist"})
		return
	}

	// 4. Issue Brand New 15-Minutes access token
	newAccessToken, err := jwt.GenerateAccessToken(user.ID, user.Role)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "Failed to generate access token"})
		return
	}

	// Return new Access Token
	json.NewEncoder(w).Encode(map[string]any{
		"access_token": newAccessToken,
		"accessToken":  newAccessToken,
	})
}

func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie("refresh_token")

	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "Invalid refresh token"})
		return
	}


	h.DB.Where("token = ?", cookie.Value).Delete(&RefreshToken{})


	http.SetCookie(w, &http.Cookie{
		Name:     "refresh_token",
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
	})

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{
		"message": "Logout successful",
	})
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	// Read Authorization header
	authHeader := r.Header.Get("Authorization")
	if authHeader == "" || len(authHeader) < 8 || authHeader[:7] != "Bearer " {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "Unauthorized"})
		return
	}

	tokenStr := authHeader[7:]
	claims, err := jwt.ValidateAccessToken(tokenStr)
	if err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid or expired token"})
		return
	}

	var user User
	if err := h.DB.First(&user, "id = ?", claims.UserID).Error; err != nil {
		w.WriteHeader(http.StatusNotFound)
		json.NewEncoder(w).Encode(map[string]string{"error": "User not found"})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(ToUserResponse(user))
}
