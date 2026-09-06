package auth

import "time"

type User struct {
	ID               int64     `gorm:"primaryKey;autoIncrement" json:"id"`
	Email            string    `gorm:"uniqueIndex;not null" json:"email"`
	Name             string    `json:"name"`
	Password         string    `gorm:"not null" json:"-"`
	RegNo            *string   `gorm:"uniqueIndex" json:"reg_no,omitempty"`
	RegistrationYear int       `json:"year"`
	Dob              *string   `gorm:"type:date" json:"dob,omitempty"` // YYYY-MM-DD
	CreatedAt        time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt        time.Time `gorm:"autoUpdateTime" json:"updated_at"`
	Role             string    `gorm:"not null;default:'Student'" json:"role"` // Student | Staff | Admin
}

// CreateUserRequest - Used when Creating or Updating the User
type CreateUserRequest struct {
	Email            string `json:"email"`
	Name             string `json:"name"`
	Password         string `json:"password"`
	RegNo            string `json:"reg_no"`
	Role             string `json:"role"`
	Dob              string `json:"dob"`
	RegistrationYear int    `json:"year"`
}

// LoginRequest - Used when User Logins
type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type RefreshToken struct {
	ID        int64  `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID    int64  `gorm:"index" json:"user_id"`
	Token     string `gorm:"uniqueIndex" json:"token"`
	ExpiresAt time.Time
	CreatedAt time.Time
}

type RefreshTokenRequest struct {
	RefreshToken string `json:"refresh_token"`
}
