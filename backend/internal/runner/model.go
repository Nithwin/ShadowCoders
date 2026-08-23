package runner

import "time"

// ExecutorNode represents a registered standalone code-executor worker instance
type ExecutorNode struct {
	ID             string    `json:"id"`
	URL            string    `json:"url"` // e.g. http://127.0.0.1:9090 or http://192.168.1.50:9090
	Languages      []string  `json:"languages"`
	MaxConcurrency int       `json:"maxConcurrency"`
	ActiveJobs     int       `json:"activeJobs"`
	Status         string    `json:"status"` // ONLINE, BUSY, OFFLINE
	LastHeartbeat  time.Time `json:"lastHeartbeat"`
}

// RegisterRequest payload sent by worker node on startup
type RegisterRequest struct {
	ID             string   `json:"id"`
	URL            string   `json:"url"`
	Languages      []string `json:"languages"`
	MaxConcurrency int      `json:"maxConcurrency"`
	Secret         string   `json:"secret"`
}

// DeregisterRequest payload sent by worker node on shutdown (Ctrl+C / SIGTERM)
type DeregisterRequest struct {
	ID     string `json:"id"`
	Secret string `json:"secret"`
}

// HeartbeatRequest payload sent periodically by worker nodes
type HeartbeatRequest struct {
	ID         string `json:"id"`
	ActiveJobs int    `json:"activeJobs"`
	Secret     string `json:"secret"`
}

// ExecuteCodeRequest sent by frontend / student attempt
type ExecuteCodeRequest struct {
	Language   string     `json:"language"` // python, cpp, java, javascript, go
	Code       string     `json:"code"`
	Stdin      string     `json:"stdin"`
	Testcases  []Testcase `json:"testcases"`
	TimeoutSec int        `json:"timeoutSec"`
}

type Testcase struct {
	ID             string `json:"id,omitempty"`
	Input          string `json:"input"`
	ExpectedOutput string `json:"expectedOutput"`
}

// TestcaseResult returned per testcase
type TestcaseResult struct {
	Input          string `json:"input"`
	ExpectedOutput string `json:"expectedOutput"`
	ActualOutput   string `json:"actualOutput"`
	Passed         bool   `json:"passed"`
	Error          string `json:"error,omitempty"`
}

// ExecuteCodeResponse returned to student / attempt runner
type ExecuteCodeResponse struct {
	Verdict        string           `json:"verdict"` // ACCEPTED, WRONG_ANSWER, TIME_LIMIT_EXCEEDED, COMPILATION_ERROR, RUNTIME_ERROR
	Stdout         string           `json:"stdout"`
	Stderr         string           `json:"stderr"`
	ExecutionTime  int64            `json:"executionTimeMs"`
	MemoryUsage    int64            `json:"memoryUsageKb"`
	TestcasePassed int              `json:"testcasePassed"`
	TestcaseTotal  int              `json:"testcaseTotal"`
	Results        []TestcaseResult `json:"results,omitempty"`
	ExecutorID     string           `json:"executorId"`
}
