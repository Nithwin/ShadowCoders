package auth

import (
	"net/http"

	"gorm.io/gorm"
)

const baseURL = "/api/v1/auth"

func setBaseURL(method string, url string) string {
	return method + " " + baseURL + url
}

func RegisterRoutes(mux *http.ServeMux, db *gorm.DB) {
	handler := NewAuthHandler(db)

	mux.HandleFunc(setBaseURL("POST", "/register"), handler.RegisterUser)
	mux.HandleFunc(setBaseURL("POST", "/login"), handler.LoginUser)
	mux.HandleFunc(setBaseURL("POST", "/refresh"), handler.RefreshToken)

}
