package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

type Config struct {
	ID             string
	Port           string
	MasterURL      string
	Secret         string
	MaxConcurrency int
}

func main() {
	// Step 1: Initialize configuration from environment variables or sensible defaults
	port := getEnv("PORT", "9090")
	masterURL := getEnv("MASTER_URL", "http://127.0.0.1:8080")
	secret := getEnv("EXECUTOR_SECRET", "default-shared-secret-key")
	id := getEnv("EXECUTOR_ID", fmt.Sprintf("executor-node-%s", port))

	cfg := Config{
		ID:             id,
		Port:           port,
		MasterURL:      masterURL,
		Secret:         secret,
		MaxConcurrency: 4,
	}

	// Step 2: Auto-register this executor node with Master Backend API on startup
	registerWithMaster(cfg)

	// Step 3: Start background heartbeat ticker sending pings every 10 seconds
	go startHeartbeatLoop(cfg)

	// Step 4: Setup HTTP router for code execution requests
	mux := http.NewServeMux()
	mux.HandleFunc("POST /execute", handleExecute)
	mux.HandleFunc("GET /health", handleHealth)

	server := &http.Server{
		Addr:    ":" + port,
		Handler: mux,
	}

	// Step 5: Listen for OS termination signals (SIGINT, SIGTERM, Ctrl+C)
	stopChan := make(chan os.Signal, 1)
	signal.Notify(stopChan, os.Interrupt, syscall.SIGINT, syscall.SIGTERM)

	go func() {
		log.Printf("🚀 Code Executor Worker [%s] listening on http://localhost:%s\n", cfg.ID, cfg.Port)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server error: %v\n", err)
		}
	}()

	// Step 6: Block until OS signal is received (Ctrl+C pressed)
	<-stopChan
	log.Println("🛑 Shutdown signal received — initiating graceful deregistration...")

	// Step 7: Send Deregistration request to Master Backend before exiting
	deregisterFromMaster(cfg)

	// Step 8: Shutdown HTTP server cleanly
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := server.Shutdown(ctx); err != nil {
		log.Printf("Server shutdown error: %v\n", err)
	}

	log.Println("👋 Code Executor Worker stopped successfully.")
}

// handleExecute receives proxied execution requests from Master Backend
func handleExecute(w http.ResponseWriter, r *http.Request) {
	var req ExecuteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	// Execute code in sandbox
	res := RunCode(req)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(res)
}

// handleHealth returns basic worker health status
func handleHealth(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]bool{"status": true})
}

// registerWithMaster registers worker with Master Backend
func registerWithMaster(cfg Config) {
	url := fmt.Sprintf("%s/api/v1/internal/executors/register", cfg.MasterURL)
	payload := map[string]any{
		"id":             cfg.ID,
		"url":            fmt.Sprintf("http://127.0.0.1:%s", cfg.Port),
		"languages":      []string{"python", "cpp", "java", "javascript", "go"},
		"maxConcurrency": cfg.MaxConcurrency,
		"secret":         cfg.Secret,
	}

	body, _ := json.Marshal(payload)
	resp, err := http.Post(url, "application/json", bytes.NewBuffer(body))
	if err != nil {
		log.Printf("⚠️ Master registration failed: %v (Master might be starting up...)\n", err)
		return
	}
	defer resp.Body.Close()
	log.Printf("✅ Registered with Master Backend at %s\n", cfg.MasterURL)
}

// deregisterFromMaster deregisters worker from Master Backend on Ctrl+C shutdown
func deregisterFromMaster(cfg Config) {
	url := fmt.Sprintf("%s/api/v1/internal/executors/deregister", cfg.MasterURL)
	payload := map[string]string{
		"id":     cfg.ID,
		"secret": cfg.Secret,
	}

	body, _ := json.Marshal(payload)
	client := &http.Client{Timeout: 3 * time.Second}
	resp, err := client.Post(url, "application/json", bytes.NewBuffer(body))
	if err != nil {
		log.Printf("⚠️ Deregistration error: %v\n", err)
		return
	}
	defer resp.Body.Close()
	log.Printf("🔴 Successfully deregistered [%s] from Master Backend.\n", cfg.ID)
}

// startHeartbeatLoop sends periodic heartbeats every 10 seconds
func startHeartbeatLoop(cfg Config) {
	ticker := time.NewTicker(10 * time.Second)
	url := fmt.Sprintf("%s/api/v1/internal/executors/heartbeat", cfg.MasterURL)
	client := &http.Client{Timeout: 3 * time.Second}

	for range ticker.C {
		payload := map[string]any{
			"id":         cfg.ID,
			"activeJobs": 0,
			"secret":     cfg.Secret,
		}
		body, _ := json.Marshal(payload)
		resp, err := client.Post(url, "application/json", bytes.NewBuffer(body))
		if err == nil {
			resp.Body.Close()
		}
	}
}

func getEnv(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}
