package runner

import (
	"backend/pkg/middleware"
	"net/http"
)

func RegisterRoutes(mux *http.ServeMux) {
	h := NewHandler()

	// Internal Worker Endpoints (Secret Auth)
	mux.HandleFunc("POST /api/v1/internal/executors/register", h.RegisterExecutor)
	mux.HandleFunc("POST /api/v1/internal/executors/deregister", h.DeregisterExecutor)
	mux.HandleFunc("POST /api/v1/internal/executors/heartbeat", h.HeartbeatExecutor)
	mux.HandleFunc("GET /api/v1/internal/executors", h.ListExecutors)

	// Protected Student Endpoint for Code Execution
	executeHandler := middleware.AuthMiddleware(http.HandlerFunc(h.ExecuteCode))
	mux.Handle("POST /api/v1/student/code/execute", executeHandler)
	mux.Handle("POST /student/code/execute", executeHandler)
}
