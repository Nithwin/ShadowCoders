package auth

import "gorm.io/gorm"

type Repo struct {
	db *gorm.DB
}

func NewRepo(db *gorm.DB) *Repo {
	return &Repo{db: db}
}

func (r *Repo) CreateUser(user *User) error {
	return r.db.Create(user).Error
}

func (r *Repo) GetUserByEmail(email string) (*User, error) {
	var existingUser User
	if err := r.db.Where("email = ?", email).First(&existingUser).Error; err != nil {
		return nil, err
	}

	return &existingUser, nil
}
