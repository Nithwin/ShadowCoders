package auth

import (
	"context"

	"gorm.io/gorm"
)

type Repo struct {
	db *gorm.DB
}

func NewRepo(db *gorm.DB) *Repo {
	return &Repo{db: db}
}

func (r *Repo) CreateUser(ctx context.Context, user *User) error {
	return r.db.WithContext(ctx).Create(user).Error
}

func (r *Repo) GetUserByEmail(ctx context.Context, email string) (*User, error) {
	var existingUser User
	if err := r.db.WithContext(ctx).
		Where("email = ?", email).
		First(&existingUser).Error; err != nil {
		return nil, err
	}

	return &existingUser, nil
}

func (r *Repo) CreateRefreshToken(ctx context.Context, refreshToken *RefreshToken) error {
	return r.db.WithContext(ctx).Create(refreshToken).Error
}

func (r *Repo) GetUserByRegisterNumber(ctx context.Context, registerNumber string) (*User, error) {
	var existingUser User
	if err := r.db.WithContext(ctx).
		Where("reg_no = ?", registerNumber).
		First(&existingUser).Error; err != nil {
		return nil, err
	}
	return &existingUser, nil
}
