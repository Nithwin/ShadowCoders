package runner

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"time"
)

// Handler holds references to global registry and shared secret
type Handler struct {
	Secret string
}

func NewHandler() *Handler {
	secret := os.Getenv("EXECUTOR_SECRET")
	if secret == "" {
		secret = "default-shared-secret-key"
	}
	return &Handler{Secret: secret}
}

// RegisterExecutor handles POST /api/v1/internal/executors/register
// Called by standalone code-executor microservice on startup.
func (h *Handler) RegisterExecutor(w http.ResponseWriter, r *http.Request) {
	// Step 1: Decode incoming worker registration payload
	var req RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	// Step 2: Validate shared secret key
	if req.Secret != h.Secret {
		http.Error(w, `{"error":"Unauthorized executor secret"}`, http.StatusUnauthorized)
		return
	}

	// Step 3: Register node in global worker pool
	GlobalRegistry.RegisterNode(req)

	// Step 4: Return success response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"success": true,
		"message": "Registered successfully",
	})
}

// DeregisterExecutor handles POST /api/v1/internal/executors/deregister
// Called by standalone code-executor microservice on shutdown (Ctrl+C / SIGTERM).
func (h *Handler) DeregisterExecutor(w http.ResponseWriter, r *http.Request) {
	// Step 1: Decode deregistration request
	var req DeregisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	// Step 2: Validate shared secret key
	if req.Secret != h.Secret {
		http.Error(w, `{"error":"Unauthorized executor secret"}`, http.StatusUnauthorized)
		return
	}

	// Step 3: Remove node from registry
	GlobalRegistry.DeregisterNode(req.ID)

	// Step 4: Return success response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"success": true,
		"message": "Deregistered successfully",
	})
}

// HeartbeatExecutor handles POST /api/v1/internal/executors/heartbeat
// Called periodically by standalone code-executor workers.
func (h *Handler) HeartbeatExecutor(w http.ResponseWriter, r *http.Request) {
	// Step 1: Decode heartbeat payload
	var req HeartbeatRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	// Step 2: Validate shared secret key
	if req.Secret != h.Secret {
		http.Error(w, `{"error":"Unauthorized executor secret"}`, http.StatusUnauthorized)
		return
	}

	// Step 3: Update heartbeat timestamp in registry
	updated := GlobalRegistry.HeartbeatNode(req)
	if !updated {
		http.Error(w, `{"error":"Worker node not found"}`, http.StatusNotFound)
		return
	}

	// Step 4: Return HTTP 200 OK
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]bool{"success": true})
}

// ListExecutors handles GET /api/v1/internal/executors
// Returns active worker nodes status for monitoring.
func (h *Handler) ListExecutors(w http.ResponseWriter, r *http.Request) {
	nodes := GlobalRegistry.ListNodes()
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"executors": nodes,
		"count":     len(nodes),
	})
}

// ExecuteCode handles POST /api/v1/student/code/execute
// Selects the least loaded worker node from pool and proxies code execution request to it.
func (h *Handler) ExecuteCode(w http.ResponseWriter, r *http.Request) {
	// Step 1: Decode student code execution request
	var req ExecuteCodeRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	if req.Language == "" || req.Code == "" {
		http.Error(w, `{"error":"Language and Code are required"}`, http.StatusBadRequest)
		return
	}

	if req.TimeoutSec <= 0 {
		req.TimeoutSec = 5 // default 5s timeout
	}

	// Step 2: Find the least loaded online worker supporting the target language
	workerNode, err := GlobalRegistry.GetLeastLoadedWorker(req.Language)
	if err != nil {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusServiceUnavailable)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "No available code execution workers found for language " + req.Language,
		})
		return
	}

	// Step 3: Proxy the execution request to selected worker node URL
	workerURL := fmt.Sprintf("%s/execute", workerNode.URL)
	payloadBytes, _ := json.Marshal(req)

	client := &http.Client{
		Timeout: time.Duration(req.TimeoutSec+3) * time.Second,
	}

	proxyReq, err := http.NewRequest("POST", workerURL, bytes.NewBuffer(payloadBytes))
	if err != nil {
		http.Error(w, `{"error":"Failed to build proxy request"}`, http.StatusInternalServerError)
		return
	}
	proxyReq.Header.Set("Content-Type", "application/json")
	proxyReq.Header.Set("X-Executor-Secret", h.Secret)

	resp, err := client.Do(proxyReq)
	if err != nil {
		// Mark worker offline if unreachable
		workerNode.Status = "OFFLINE"
		http.Error(w, `{"error":"Worker node unreachable"}`, http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()

	// Step 4: Decode worker response and forward to client
	var result ExecuteCodeResponse
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		http.Error(w, `{"error":"Failed to decode worker execution response"}`, http.StatusInternalServerError)
		return
	}

	result.ExecutorID = workerNode.ID

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(result)
}
