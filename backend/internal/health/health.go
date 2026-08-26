package health

import (
	"encoding/json"
	"fmt"
	"net/http"
)

// HandleHealth - Returns the health status of the backend
func HandleHealth(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if err := json.NewEncoder(w).Encode(map[string]string{"status": "ok"}); err != nil {
		fmt.Println(err)
	}
}
