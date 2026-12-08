package database

import (
	"fmt"

	"backend/internal/config"
	"backend/internal/models"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func Connect(cfg config.Config) (*gorm.DB, error) {
	dsn := fmt.Sprintf(
		"host=%s user=%s password=%s dbname=%s port=%s sslmode=%s",
		cfg.DBHost, cfg.DBUser, cfg.DBPassword, cfg.DBName, cfg.DBPort, cfg.DBSSLMode,
	)

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Warn),
	})
	if err != nil {
		return nil, fmt.Errorf("failed to connect database: %w", err)
	}
	return db, nil
}

// Migrate creates the full schema and reconciles the old auth-only schema.
func Migrate(db *gorm.DB) error {
	// The first Go backend created refresh_tokens with a plaintext `token`
	// column. Drop that empty legacy table so the hashed-token schema can be
	// created cleanly.
	if db.Migrator().HasTable(&models.RefreshToken{}) &&
		db.Migrator().HasColumn(&models.RefreshToken{}, "token") {
		if err := db.Migrator().DropTable(&models.RefreshToken{}); err != nil {
			return fmt.Errorf("drop legacy refresh_tokens: %w", err)
		}
	}

	if err := db.AutoMigrate(models.AllModels()...); err != nil {
		return fmt.Errorf("auto migrate: %w", err)
	}

	// Removed reward features: drop their tables and the old balance column.
	for _, stmt := range []string{
		`DROP TABLE IF EXISTS redeem_items`,
		`DROP TABLE IF EXISTS redeem_orders`,
		`DROP TABLE IF EXISTS points_history`,
		`ALTER TABLE users DROP COLUMN IF EXISTS points`,
	} {
		if err := db.Exec(stmt).Error; err != nil {
			return fmt.Errorf("drop removed points schema: %w", err)
		}
	}

	// Composite uniqueness (mirrors the Prisma constraints).
	stmts := []string{
		`CREATE UNIQUE INDEX IF NOT EXISTS uniq_attempt_exam_student_no ON attempts (exam_id, student_id, attempt_no)`,
		`CREATE UNIQUE INDEX IF NOT EXISTS uniq_response_attempt_question ON responses (attempt_id, question_id)`,
		`CREATE UNIQUE INDEX IF NOT EXISTS uniq_section_question ON section_questions (section_id, question_id)`,
		`CREATE UNIQUE INDEX IF NOT EXISTS uniq_attempt_section ON attempt_sections (attempt_id, section_id)`,
		`CREATE UNIQUE INDEX IF NOT EXISTS uniq_dynamic_session ON dynamic_exam_sessions (student_id, exam_id)`,
		`CREATE INDEX IF NOT EXISTS idx_attempts_exam_student_status ON attempts (exam_id, student_id, status)`,
		`CREATE INDEX IF NOT EXISTS idx_attempts_exam_status ON attempts (exam_id, status)`,
		`CREATE INDEX IF NOT EXISTS idx_attempts_submitted_at ON attempts (submitted_at)`,
		`CREATE INDEX IF NOT EXISTS idx_proctoring_attempt_timestamp ON proctoring_events (attempt_id, timestamp)`,
	}
	for _, s := range stmts {
		if err := db.Exec(s).Error; err != nil {
			return fmt.Errorf("index: %w", err)
		}
	}
	return nil
}
