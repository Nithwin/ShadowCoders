package auth_test

import (
	"backend/internal/auth"
	"backend/pkg/database"
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/joho/godotenv"
	"gorm.io/gorm"
)

// setupTestEnvironment loads .env, connects to PostgreSQL, and configures the router
func setupTestEnvironment(t *testing.T) (*http.ServeMux, *gorm.DB) {
	t.Helper()

	// Load backend .env from two levels up
	_ = godotenv.Load("../../.env")
	if os.Getenv("DB_NAME") == "" {
		// Fallback for default local dev values if .env path differs
		os.Setenv("DB_HOST", "127.0.0.1")
		os.Setenv("DB_PORT", "5433")
		os.Setenv("DB_USER", "postgres")
		os.Setenv("DB_PASSWORD", "postgres")
		os.Setenv("DB_NAME", "examportal")
		os.Setenv("DB_SSLMODE", "disable")
		os.Setenv("JWT_SECRET", "testsecret123")
	}

	db, err := database.ConnectDB()
	if err != nil {
		t.Fatalf("Failed to connect to database for testing: %v", err)
	}

	// Ensure schema is up to date
	if err := db.AutoMigrate(&auth.User{}, &auth.RefreshToken{}); err != nil {
		t.Fatalf("AutoMigrate failed: %v", err)
	}

	mux := http.NewServeMux()
	auth.RegisterRoutes(mux, db)

	return mux, db
}

// ============================================================================
// 1. POST /api/v1/auth/register Tests
// ============================================================================
func TestRegisterEndpoint(t *testing.T) {
	mux, db := setupTestEnvironment(t)

	testEmail := "test_suite_student1@example.com"
	testRegNo := "REG_TEST_9901"

	// Cleanup test users before and after
	cleanup := func() {
		db.Exec("DELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test_suite_%')")
		db.Exec("DELETE FROM users WHERE email LIKE 'test_suite_%'")
	}
	cleanup()
	defer cleanup()

	t.Run("Success: Valid student registration", func(t *testing.T) {
		payload := map[string]any{
			"email":    testEmail,
			"name":     "Suite Student One",
			"password": "password123",
			"reg_no":   testRegNo,
			"role":     "Student",
			"dob":      "2002-05-14",
			"year":     2024,
		}
		body, _ := json.Marshal(payload)

		req := httptest.NewRequest("POST", "/api/v1/auth/register", bytes.NewBuffer(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusCreated {
			t.Fatalf("Expected 201 Created, got %d. Body: %s", w.Code, w.Body.String())
		}

		var resp map[string]any
		if err := json.NewDecoder(w.Body).Decode(&resp); err != nil {
			t.Fatalf("Failed to decode response: %v", err)
		}

		if resp["message"] != "User Created Successfully" {
			t.Errorf("Unexpected message: %v", resp["message"])
		}

		userMap, ok := resp["user"].(map[string]any)
		if !ok || userMap["email"] != testEmail {
			t.Errorf("Expected user email %s, got: %v", testEmail, userMap["email"])
		}
	})

	t.Run("Failure: Duplicate email returns 409 Conflict", func(t *testing.T) {
		payload := map[string]any{
			"email":    testEmail, // duplicate
			"name":     "Another Student",
			"password": "password123",
			"year":     2024,
		}
		body, _ := json.Marshal(payload)

		req := httptest.NewRequest("POST", "/api/v1/auth/register", bytes.NewBuffer(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusConflict {
			t.Errorf("Expected 409 Conflict, got %d. Body: %s", w.Code, w.Body.String())
		}
	})

	t.Run("Failure: Duplicate reg_no returns 409 Conflict", func(t *testing.T) {
		payload := map[string]any{
			"email":    "test_suite_unique_email@example.com",
			"name":     "Different Student",
			"password": "password123",
			"reg_no":   testRegNo, // duplicate reg_no
			"year":     2024,
		}
		body, _ := json.Marshal(payload)

		req := httptest.NewRequest("POST", "/api/v1/auth/register", bytes.NewBuffer(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusConflict {
			t.Errorf("Expected 409 Conflict, got %d. Body: %s", w.Code, w.Body.String())
		}
	})

	t.Run("Failure: Disallow Staff role registration", func(t *testing.T) {
		payload := map[string]any{
			"email":    "test_suite_staff@example.com",
			"name":     "Staff User",
			"password": "password123",
			"role":     "Staff",
			"year":     2024,
		}
		body, _ := json.Marshal(payload)

		req := httptest.NewRequest("POST", "/api/v1/auth/register", bytes.NewBuffer(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusBadRequest {
			t.Errorf("Expected 400 Bad Request, got %d. Body: %s", w.Code, w.Body.String())
		}
	})

	t.Run("Failure: Password shorter than 6 characters", func(t *testing.T) {
		payload := map[string]any{
			"email":    "test_suite_shortpass@example.com",
			"name":     "Short Pass",
			"password": "123",
			"year":     2024,
		}
		body, _ := json.Marshal(payload)

		req := httptest.NewRequest("POST", "/api/v1/auth/register", bytes.NewBuffer(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusBadRequest {
			t.Errorf("Expected 400 Bad Request, got %d. Body: %s", w.Code, w.Body.String())
		}
	})

	t.Run("Failure: Invalid registration year", func(t *testing.T) {
		payload := map[string]any{
			"email":    "test_suite_year@example.com",
			"name":     "Old Year",
			"password": "password123",
			"year":     1995, // < 2000
		}
		body, _ := json.Marshal(payload)

		req := httptest.NewRequest("POST", "/api/v1/auth/register", bytes.NewBuffer(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusBadRequest {
			t.Errorf("Expected 400 Bad Request, got %d. Body: %s", w.Code, w.Body.String())
		}
	})

	t.Run("Failure: Underage date of birth (< 17 years)", func(t *testing.T) {
		payload := map[string]any{
			"email":    "test_suite_young@example.com",
			"name":     "Young Student",
			"password": "password123",
			"dob":      "2020-01-01",
			"year":     2024,
		}
		body, _ := json.Marshal(payload)

		req := httptest.NewRequest("POST", "/api/v1/auth/register", bytes.NewBuffer(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusBadRequest {
			t.Errorf("Expected 400 Bad Request, got %d. Body: %s", w.Code, w.Body.String())
		}
	})
}

// ============================================================================
// 2. POST /api/v1/auth/login Tests
// ============================================================================
func TestLoginEndpoint(t *testing.T) {
	mux, db := setupTestEnvironment(t)

	testEmail := "test_suite_login_user@example.com"
	testPassword := "supersecret123"

	// Pre-create user for login tests
	cleanup := func() {
		db.Exec("DELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE email = ?)", testEmail)
		db.Exec("DELETE FROM users WHERE email = ?", testEmail)
	}
	cleanup()
	defer cleanup()

	// Register user
	regPayload, _ := json.Marshal(map[string]any{
		"email":    testEmail,
		"name":     "Login Test User",
		"password": testPassword,
		"year":     2024,
	})
	regReq := httptest.NewRequest("POST", "/api/v1/auth/register", bytes.NewBuffer(regPayload))
	regReq.Header.Set("Content-Type", "application/json")
	mux.ServeHTTP(httptest.NewRecorder(), regReq)

	t.Run("Success: Valid credentials returns 200 with tokens", func(t *testing.T) {
		loginPayload, _ := json.Marshal(map[string]string{
			"email":    testEmail,
			"password": testPassword,
		})
		req := httptest.NewRequest("POST", "/api/v1/auth/login", bytes.NewBuffer(loginPayload))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusOK {
			t.Fatalf("Expected 200 OK, got %d. Body: %s", w.Code, w.Body.String())
		}

		var resp map[string]any
		if err := json.NewDecoder(w.Body).Decode(&resp); err != nil {
			t.Fatalf("Failed to decode response: %v", err)
		}

		if resp["access_token"] == nil || resp["access_token"] == "" {
			t.Errorf("Missing access_token in response")
		}

		rt, ok := resp["refresh_token"].(map[string]any)
		if !ok || rt["token"] == nil || rt["token"] == "" {
			t.Errorf("Missing valid refresh_token object in response")
		}
	})

	t.Run("Success: Multiple logins work without primary key collision", func(t *testing.T) {
		loginPayload, _ := json.Marshal(map[string]string{
			"email":    testEmail,
			"password": testPassword,
		})
		req := httptest.NewRequest("POST", "/api/v1/auth/login", bytes.NewBuffer(loginPayload))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusOK {
			t.Fatalf("Consecutive login failed with status %d. Body: %s", w.Code, w.Body.String())
		}
	})

	t.Run("Failure: Wrong password returns 401 Unauthorized", func(t *testing.T) {
		loginPayload, _ := json.Marshal(map[string]string{
			"email":    testEmail,
			"password": "wrong_password_attempt",
		})
		req := httptest.NewRequest("POST", "/api/v1/auth/login", bytes.NewBuffer(loginPayload))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusUnauthorized {
			t.Errorf("Expected 401 Unauthorized, got %d. Body: %s", w.Code, w.Body.String())
		}
	})

	t.Run("Failure: Non-existent user returns 401 Unauthorized", func(t *testing.T) {
		loginPayload, _ := json.Marshal(map[string]string{
			"email":    "completely_non_existent@example.com",
			"password": "anypassword",
		})
		req := httptest.NewRequest("POST", "/api/v1/auth/login", bytes.NewBuffer(loginPayload))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusUnauthorized {
			t.Errorf("Expected 401 Unauthorized, got %d. Body: %s", w.Code, w.Body.String())
		}
	})

	t.Run("Failure: Missing password returns 400 Bad Request", func(t *testing.T) {
		loginPayload, _ := json.Marshal(map[string]string{
			"email": testEmail,
		})
		req := httptest.NewRequest("POST", "/api/v1/auth/login", bytes.NewBuffer(loginPayload))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusBadRequest {
			t.Errorf("Expected 400 Bad Request, got %d. Body: %s", w.Code, w.Body.String())
		}
	})
}

// ============================================================================
// 3. POST /api/v1/auth/refresh Tests
// ============================================================================
func TestRefreshEndpoint(t *testing.T) {
	mux, db := setupTestEnvironment(t)

	testEmail := "test_suite_refresh_user@example.com"
	testPassword := "supersecret123"

	cleanup := func() {
		db.Exec("DELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE email = ?)", testEmail)
		db.Exec("DELETE FROM users WHERE email = ?", testEmail)
	}
	cleanup()
	defer cleanup()

	// 1. Register & Login to obtain a real refresh token
	regPayload, _ := json.Marshal(map[string]any{
		"email":    testEmail,
		"name":     "Refresh Test User",
		"password": testPassword,
		"year":     2024,
	})
	mux.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("POST", "/api/v1/auth/register", bytes.NewBuffer(regPayload)))

	loginPayload, _ := json.Marshal(map[string]string{"email": testEmail, "password": testPassword})
	loginReq := httptest.NewRequest("POST", "/api/v1/auth/login", bytes.NewBuffer(loginPayload))
	loginReq.Header.Set("Content-Type", "application/json")
	loginRec := httptest.NewRecorder()
	mux.ServeHTTP(loginRec, loginReq)

	var loginResp map[string]any
	json.NewDecoder(loginRec.Body).Decode(&loginResp)
	rtMap, _ := loginResp["refresh_token"].(map[string]any)
	validRefreshToken, _ := rtMap["token"].(string)

	if validRefreshToken == "" {
		t.Fatalf("Failed to obtain valid refresh token from login")
	}

	t.Run("Success: Valid refresh token issues new access token", func(t *testing.T) {
		refreshPayload, _ := json.Marshal(map[string]string{
			"refresh_token": validRefreshToken,
		})
		req := httptest.NewRequest("POST", "/api/v1/auth/refresh", bytes.NewBuffer(refreshPayload))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusOK {
			t.Fatalf("Expected 200 OK, got %d. Body: %s", w.Code, w.Body.String())
		}

		var resp map[string]any
		json.NewDecoder(w.Body).Decode(&resp)

		if resp["access_token"] == nil || resp["access_token"] == "" {
			t.Errorf("Expected new access_token, got nil or empty")
		}
	})

	t.Run("Failure: Empty refresh token returns 400 Bad Request", func(t *testing.T) {
		refreshPayload, _ := json.Marshal(map[string]string{
			"refresh_token": "",
		})
		req := httptest.NewRequest("POST", "/api/v1/auth/refresh", bytes.NewBuffer(refreshPayload))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusBadRequest {
			t.Errorf("Expected 400 Bad Request, got %d. Body: %s", w.Code, w.Body.String())
		}
	})

	t.Run("Failure: Invalid/Non-existent refresh token returns 401 Unauthorized", func(t *testing.T) {
		refreshPayload, _ := json.Marshal(map[string]string{
			"refresh_token": "completely_bogus_token_string",
		})
		req := httptest.NewRequest("POST", "/api/v1/auth/refresh", bytes.NewBuffer(refreshPayload))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()

		mux.ServeHTTP(w, req)

		if w.Code != http.StatusUnauthorized {
			t.Errorf("Expected 401 Unauthorized, got %d. Body: %s", w.Code, w.Body.String())
		}
	})
}
