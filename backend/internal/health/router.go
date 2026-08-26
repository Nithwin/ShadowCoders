package health

import "net/http"

func RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/healthz", HandleHealth)
}
