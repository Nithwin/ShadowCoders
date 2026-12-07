package config

import (
	"os"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	Port        string
	DBHost      string
	DBPort      string
	DBUser      string
	DBPassword  string
	DBName      string
	DBSSLMode   string
	JWTSecret   string
	UploadsDir  string
	CORSOrigins []string
	FrontendURL string
}

// Load reads .env (if present) and the process environment.
func Load() Config {
	_ = godotenv.Load()

	return Config{
		Port:        env("PORT", "8080"),
		DBHost:      env("DB_HOST", "127.0.0.1"),
		DBPort:      env("DB_PORT", "5433"),
		DBUser:      env("DB_USER", "postgres"),
		DBPassword:  env("DB_PASSWORD", "postgres"),
		DBName:      env("DB_NAME", "examportal"),
		DBSSLMode:   env("DB_SSLMODE", "disable"),
		JWTSecret:   env("JWT_SECRET", "dev_jwt_secret_change_me"),
		UploadsDir:  env("UPLOADS_DIR", "./uploads"),
		FrontendURL: env("FRONTEND_URL", "http://localhost:3000"),
		CORSOrigins: splitCSV(env("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")),
	}
}

func env(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return fallback
}

func splitCSV(v string) []string {
	parts := strings.Split(v, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if s := strings.TrimSpace(p); s != "" {
			out = append(out, s)
		}
	}
	return out
}
