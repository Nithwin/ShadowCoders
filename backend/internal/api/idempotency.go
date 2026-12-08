package api

import (
	"context"
	"net/http"
	"strings"
	"time"
)

// allowIdempotentRequest rejects duplicate mutating requests that carry the
// same Idempotency-Key header. It returns true when the request should proceed.
func (s *Server) allowIdempotentRequest(w http.ResponseWriter, r *http.Request, scope, resourceID string) bool {
	key := strings.TrimSpace(r.Header.Get("Idempotency-Key"))
	if key == "" || s.Cache == nil {
		return true
	}
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	ok, err := s.Cache.MarkOnce(ctx, "idempotency:"+scope+":"+resourceID+":"+key, 10*time.Minute)
	if err != nil {
		return true
	}
	if !ok {
		writeMessage(w, http.StatusOK, "Duplicate request ignored")
		return false
	}
	return true
}
