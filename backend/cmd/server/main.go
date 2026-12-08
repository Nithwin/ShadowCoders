package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"backend/internal/api"
	"backend/internal/cache"
	"backend/internal/config"
	"backend/internal/database"
	"backend/internal/models"
	"backend/pkg/jwt"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

func main() {
	cfg := config.Load()
	jwt.Init(cfg.JWTSecret)

	db, err := database.Connect(cfg)
	if err != nil {
		slog.Error("database connection failed", "error", err)
		os.Exit(1)
	}
	if err := database.Migrate(db); err != nil {
		slog.Error("database migration failed", "error", err)
		os.Exit(1)
	}
	if err := os.MkdirAll(cfg.UploadsDir, 0o755); err != nil {
		slog.Warn("could not create uploads directory", "error", err)
	}
	seedAdmin(db)

	redisClient, err := cache.Connect(cfg)
	if err != nil {
		slog.Warn("redis unavailable; continuing with in-memory fallbacks", "error", err)
		redisClient = nil
	} else {
		defer redisClient.Close()
		slog.Info("redis connected", "addr", cfg.RedisAddr)
	}

	srv := api.NewServer(db, cfg, redisClient)
	httpServer := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           srv.Router(),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	go func() {
		slog.Info("exam portal API listening", "addr", httpServer.Addr)
		if err := httpServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("server error", "error", err)
			os.Exit(1)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := httpServer.Shutdown(ctx); err != nil {
		slog.Error("graceful shutdown failed", "error", err)
	}
}

func seedAdmin(db *gorm.DB) {
	email := os.Getenv("SEED_ADMIN_EMAIL")
	password := os.Getenv("SEED_ADMIN_PASSWORD")
	if email == "" || password == "" {
		return
	}
	var user models.User
	if err := db.First(&user, "email = ?", email).Error; err == nil {
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return
	}
	hashStr := string(hash)
	name := "Administrator"
	admin := models.User{ID: uuid.NewString(), Email: email, Password: &hashStr, Role: models.RoleAdmin, Name: &name}
	if err := db.Create(&admin).Error; err != nil {
		slog.Warn("could not seed admin", "error", err)
	}
}
