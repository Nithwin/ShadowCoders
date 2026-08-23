package main

import (
	"backend/internal/analytics"
	"backend/internal/attempts"
	"backend/internal/auth"
	"backend/internal/exams"
	"backend/internal/runner"
	"backend/pkg/cache"
	"backend/pkg/database"
	"backend/pkg/middleware"
	"encoding/json"
	"fmt"
	"net/http"
)

func main() {
	// 1. Connect DB
	db, err := database.ConnectDB()
	if err != nil {
		panic(err)
	}

	// 2. Initialize Redis Cache Layer
	cache.InitRedis()

	// Automatically Create/Update PostgreSQL tables
	err = db.AutoMigrate(
		&auth.User{},
		&auth.RefreshToken{},
		&exams.Exam{},
		&exams.Question{},
		&attempts.Attempt{},
		&attempts.Response{},
	)
	if err != nil {
		panic(err)
	}
	fmt.Println("Tables created successfully")

	// Setup Routes
	mux := http.NewServeMux()

	// Route registration
	auth.RegisterRoutes(mux, db)
	exams.RegisterRoutes(mux, db)
	attempts.RegisterRoutes(mux, db)
	analytics.RegisterRoutes(mux, db)
	runner.RegisterRoutes(mux)

	mux.HandleFunc("GET /health", handleHealth)

	// Wrap entire router with CORS and Gzip response compression middleware
	finalHandler := middleware.Gzip(middleware.CORS(mux))

	fmt.Println("Listening on port http://localhost:8080")
	err = http.ListenAndServe(":8080", finalHandler)
	if err != nil {
		panic(err)
	}
}

func handleHealth(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)

	err := json.NewEncoder(w).Encode(map[string]bool{"status": true})
	if err != nil {
		panic(err)
	}
}
