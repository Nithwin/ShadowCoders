package api

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/go-playground/validator/v10"
)

var validate = validator.New(validator.WithRequiredStructEnabled())

// decodeAndValidate decodes a JSON request body and validates it with
// go-playground/validator.
func decodeAndValidate(w http.ResponseWriter, r *http.Request, dst any) bool {
	if !decodeJSON(w, r, dst) {
		return false
	}
	if err := validate.Struct(dst); err != nil {
		writeValidationError(w, err)
		return false
	}
	return true
}

// writeValidationError converts validator errors into the API error envelope.
func writeValidationError(w http.ResponseWriter, err error) {
	if validationErrors, ok := err.(validator.ValidationErrors); ok {
		messages := make([]string, 0, len(validationErrors))
		for _, fieldError := range validationErrors {
			messages = append(messages, fmt.Sprintf("%s is invalid (%s)", fieldError.Field(), fieldError.Tag()))
		}
		writeError(w, http.StatusUnprocessableEntity, "VALIDATION_ERROR", strings.Join(messages, ", "))
		return
	}
	writeError(w, http.StatusUnprocessableEntity, "VALIDATION_ERROR", "Request validation failed")
}
