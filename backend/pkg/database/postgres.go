package database

import (
	"fmt"
	"os"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func ConnectDB() (*gorm.DB, error) {
	host := getEnv("DB_HOST", "127.0.0.1")
	port := getEnv("DB_PORT", "5433")
	user := getEnv("DB_USER", "postgres")
	password := getEnv("DB_PASSWORD", "postgres")
	dbname := getEnv("DB_NAME", "examportal")
	sslmode := getEnv("DB_SSLMODE", "disable")

	dsn := fmt.Sprintf(
		"host=%s user=%s password=%s dbname=%s port=%s sslmode=%s",
		host, user, password, dbname, port, sslmode,
	)

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("failed to connect database: %w", err)
	}

	// Retrieve underlying generic *sql.DB object to configure pool settings
	sqlDB, err := db.DB()
	if err == nil {
		// SetMaxOpenConns caps maximum active open database connections
		sqlDB.SetMaxOpenConns(100)
		// SetMaxIdleConns keeps 10 warm idle connections ready for instant query execution
		sqlDB.SetMaxIdleConns(10)
		// SetConnMaxLifetime recycles connections every 1 hour to prevent stale connections
		sqlDB.SetConnMaxLifetime(1 * time.Hour)
		fmt.Println("⚡ PostgreSQL Connection Pool optimized: MaxOpen=100, MaxIdle=10, MaxLifetime=1h")
	}

	fmt.Println("Connected to PostgreSQL database successfully!")
	return db, nil
}

func getEnv(key, fallback string) string {
	if value, exists := os.LookupEnv(key); exists && value != "" {
		return value
	}
	return fallback
}
