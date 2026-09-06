package main

import (
	"backend/internal/auth"
	"backend/internal/middleware"
	"backend/internal/router"
	"backend/pkg/database"
	"context"
	"errors"
	"fmt"
	"log"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/joho/godotenv"
)

func main() {
	if err := godotenv.Load(".env"); err != nil {
		slog.Warn("No .env file found, using system environment variables")
	}

	db, err := database.ConnectDB()
	if err != nil {
		log.Fatalf("Error connecting to database: %v", err)
	}

	err = db.AutoMigrate(
		&auth.User{},
		&auth.RefreshToken{})
	if err != nil {
		log.Fatalf("Error auto-migrating database: %v", err)
	}

	fmt.Println("Table migrated")

	mux := http.NewServeMux()

	router.RegisterRoutes(mux, db)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	server := &http.Server{
		Addr:    fmt.Sprintf(":%s", port),
		Handler: middleware.CORS(mux),
	}

	fmt.Println("Server running in localhost:", port)

	ctx, stop := signal.NotifyContext(
		context.Background(),
		os.Interrupt,
		syscall.SIGTERM,
	)
	defer stop()

	go func() {
		if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("listen: %s\n", err)
		}
	}()

	<-ctx.Done()

	shutDownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err = server.Shutdown(shutDownCtx); err != nil {
		log.Fatal("Server Shutdown:", err)
	}
}
