package main

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

type Testcase struct {
	ID             string `json:"id,omitempty"`
	Input          string `json:"input"`
	ExpectedOutput string `json:"expectedOutput"`
}

type TestcaseResult struct {
	Input          string `json:"input"`
	ExpectedOutput string `json:"expectedOutput"`
	ActualOutput   string `json:"actualOutput"`
	Passed         bool   `json:"passed"`
	Error          string `json:"error,omitempty"`
}

type ExecuteRequest struct {
	Language   string     `json:"language"`
	Code       string     `json:"code"`
	Stdin      string     `json:"stdin"`
	Testcases  []Testcase `json:"testcases"`
	TimeoutSec int        `json:"timeoutSec"`
}

type ExecuteResponse struct {
	Verdict        string           `json:"verdict"` // ACCEPTED, WRONG_ANSWER, TIME_LIMIT_EXCEEDED, COMPILATION_ERROR, RUNTIME_ERROR
	Stdout         string           `json:"stdout"`
	Stderr         string           `json:"stderr"`
	ExecutionTime  int64            `json:"executionTimeMs"`
	MemoryUsage    int64            `json:"memoryUsageKb"`
	TestcasePassed int              `json:"testcasePassed"`
	TestcaseTotal  int              `json:"testcaseTotal"`
	Results        []TestcaseResult `json:"results,omitempty"`
}

// RunCode compiles and executes code inside a Docker container (or host sandbox fallback)
func RunCode(req ExecuteRequest) ExecuteResponse {
	if req.TimeoutSec <= 0 {
		req.TimeoutSec = 10
	}

	// Step 1: Create isolated temporary directory for source files
	tmpDir, err := os.MkdirTemp("", "sandbox_*")
	if err != nil {
		return ExecuteResponse{
			Verdict: "RUNTIME_ERROR",
			Stderr:  fmt.Sprintf("Failed to create temp sandbox: %v", err),
		}
	}
	defer os.RemoveAll(tmpDir)

	// Grant read/write permissions for container volume mount
	_ = os.Chmod(tmpDir, 0777)

	language := strings.ToLower(req.Language)

	switch language {
	case "python", "py", "python3":
		return runPython(tmpDir, req)
	case "cpp", "c++", "c":
		return runCPP(tmpDir, req)
	case "javascript", "js", "node":
		return runJS(tmpDir, req)
	case "java":
		return runJava(tmpDir, req)
	case "go", "golang":
		return runGo(tmpDir, req)
	default:
		return ExecuteResponse{
			Verdict: "COMPILATION_ERROR",
			Stderr:  fmt.Sprintf("Unsupported language: %s", req.Language),
		}
	}
}

// runPython handles Python script execution
func runPython(tmpDir string, req ExecuteRequest) ExecuteResponse {
	filePath := filepath.Join(tmpDir, "script.py")
	if err := os.WriteFile(filePath, []byte(req.Code), 0644); err != nil {
		return ExecuteResponse{Verdict: "RUNTIME_ERROR", Stderr: err.Error()}
	}

	return executeInContainerOrHost(tmpDir, req, "python:3.11-slim", "python3", []string{"/sandbox/script.py"}, "python3", []string{filePath})
}

// runCPP handles C++ compilation and execution
func runCPP(tmpDir string, req ExecuteRequest) ExecuteResponse {
	sourcePath := filepath.Join(tmpDir, "solution.cpp")
	binaryPath := filepath.Join(tmpDir, "solution")

	if err := os.WriteFile(sourcePath, []byte(req.Code), 0644); err != nil {
		return ExecuteResponse{Verdict: "RUNTIME_ERROR", Stderr: err.Error()}
	}

	// Compile C++ source code
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	cmd := exec.CommandContext(ctx, "g++", "-O2", sourcePath, "-o", binaryPath)
	var compileErr bytes.Buffer
	cmd.Stderr = &compileErr

	if err := cmd.Run(); err != nil {
		return ExecuteResponse{
			Verdict: "COMPILATION_ERROR",
			Stderr:  compileErr.String(),
		}
	}

	return executeInContainerOrHost(tmpDir, req, "gcc:latest", "/sandbox/solution", []string{}, binaryPath, []string{})
}

// runJS handles JavaScript execution via Node
func runJS(tmpDir string, req ExecuteRequest) ExecuteResponse {
	filePath := filepath.Join(tmpDir, "solution.js")
	if err := os.WriteFile(filePath, []byte(req.Code), 0644); err != nil {
		return ExecuteResponse{Verdict: "RUNTIME_ERROR", Stderr: err.Error()}
	}

	return executeInContainerOrHost(tmpDir, req, "node:18-alpine", "node", []string{"/sandbox/solution.js"}, "node", []string{filePath})
}

// runJava handles Java compilation and execution
func runJava(tmpDir string, req ExecuteRequest) ExecuteResponse {
	sourcePath := filepath.Join(tmpDir, "Main.java")
	if err := os.WriteFile(sourcePath, []byte(req.Code), 0644); err != nil {
		return ExecuteResponse{Verdict: "RUNTIME_ERROR", Stderr: err.Error()}
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	cmd := exec.CommandContext(ctx, "javac", sourcePath)
	var compileErr bytes.Buffer
	cmd.Stderr = &compileErr

	if err := cmd.Run(); err != nil {
		return ExecuteResponse{
			Verdict: "COMPILATION_ERROR",
			Stderr:  compileErr.String(),
		}
	}

	return executeInContainerOrHost(tmpDir, req, "openjdk:17-slim", "java", []string{"-cp", "/sandbox", "Main"}, "java", []string{"-cp", tmpDir, "Main"})
}

// runGo handles Go source execution
func runGo(tmpDir string, req ExecuteRequest) ExecuteResponse {
	sourcePath := filepath.Join(tmpDir, "main.go")
	if err := os.WriteFile(sourcePath, []byte(req.Code), 0644); err != nil {
		return ExecuteResponse{Verdict: "RUNTIME_ERROR", Stderr: err.Error()}
	}

	return executeInContainerOrHost(tmpDir, req, "golang:1.22-alpine", "go", []string{"run", "/sandbox/main.go"}, "go", []string{"run", sourcePath})
}

// executeInContainerOrHost executes code inside Docker container if Docker is available, otherwise falls back to host execution
func executeInContainerOrHost(tmpDir string, req ExecuteRequest, dockerImage string, containerCmd string, containerArgs []string, hostCmd string, hostArgs []string) ExecuteResponse {
	useDocker := os.Getenv("USE_DOCKER") == "true"

	// Check if docker daemon is reachable and image is pulled locally
	if useDocker {
		if _, err := exec.Command("docker", "image", "inspect", dockerImage).Output(); err == nil {
			// Construct Docker run command with strict security isolation:
			// --rm: remove container on exit
			// --net=none: disable network access (prevents exfiltration/malware)
			// --memory=128m: limit RAM to 128MB
			// --cpus=0.5: limit CPU usage
			// -v tmpDir:/sandbox: mount source code directory
			dockerArgs := []string{
				"run", "--rm", "-i",
				"--net=none",
				"--memory=128m",
				"--cpus=0.5",
				"-v", fmt.Sprintf("%s:/sandbox", tmpDir),
				"-w", "/sandbox",
				dockerImage,
				containerCmd,
			}
			dockerArgs = append(dockerArgs, containerArgs...)

			return runExecutionLoop(req, "docker", dockerArgs)
		}
	}

	// Fallback to direct host execution if Docker is disabled or image not cached locally
	return runExecutionLoop(req, hostCmd, hostArgs)
}

// runExecutionLoop handles testcase suite or single input execution
func runExecutionLoop(req ExecuteRequest, command string, args []string) ExecuteResponse {
	timeout := time.Duration(req.TimeoutSec) * time.Second

	// Case 1: Testcase Suite Execution
	if len(req.Testcases) > 0 {
		var results []TestcaseResult
		passedCount := 0
		var totalTime int64 = 0

		for _, tc := range req.Testcases {
			out, timeMs, err, tLE := runProcess(command, args, tc.Input, timeout)

			res := TestcaseResult{
				Input:          tc.Input,
				ExpectedOutput: strings.TrimSpace(tc.ExpectedOutput),
				ActualOutput:   strings.TrimSpace(out),
			}

			totalTime += timeMs

			if tLE {
				res.Error = "Time Limit Exceeded"
				res.Passed = false
			} else if err != nil {
				res.Error = err.Error()
				res.Passed = false
			} else if strings.TrimSpace(out) == strings.TrimSpace(tc.ExpectedOutput) {
				res.Passed = true
				passedCount++
			} else {
				res.Passed = false
			}

			results = append(results, res)
		}

		verdict := "ACCEPTED"
		if passedCount < len(req.Testcases) {
			verdict = "WRONG_ANSWER"
		}

		return ExecuteResponse{
			Verdict:        verdict,
			ExecutionTime:  totalTime / int64(len(req.Testcases)),
			TestcasePassed: passedCount,
			TestcaseTotal:  len(req.Testcases),
			Results:        results,
		}
	}

	// Case 2: Custom Stdin / Single Input Execution (returns stdout for student inspection)
	out, timeMs, err, tLE := runProcess(command, args, req.Stdin, timeout)

	if tLE {
		return ExecuteResponse{
			Verdict:       "TIME_LIMIT_EXCEEDED",
			Stderr:        "Time Limit Exceeded",
			ExecutionTime: timeMs,
		}
	}

	if err != nil {
		return ExecuteResponse{
			Verdict:       "RUNTIME_ERROR",
			Stderr:        err.Error(),
			ExecutionTime: timeMs,
		}
	}

	return ExecuteResponse{
		Verdict:       "ACCEPTED",
		Stdout:        out,
		ExecutionTime: timeMs,
	}
}

// runProcess spawns OS process with stdin, stdout, stderr, and timeout handling
func runProcess(command string, args []string, input string, timeout time.Duration) (string, int64, error, bool) {
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()

	cmd := exec.CommandContext(ctx, command, args...)

	if input != "" {
		cmd.Stdin = strings.NewReader(input)
	}

	var stdoutBuf, stderrBuf bytes.Buffer
	cmd.Stdout = &stdoutBuf
	cmd.Stderr = &stderrBuf

	start := time.Now()
	err := cmd.Run()
	durationMs := time.Since(start).Milliseconds()

	if ctx.Err() == context.DeadlineExceeded {
		return "", durationMs, fmt.Errorf("Time Limit Exceeded"), true
	}

	if err != nil {
		errMsg := stderrBuf.String()
		if errMsg == "" {
			errMsg = err.Error()
		}
		return "", durationMs, fmt.Errorf("%s", errMsg), false
	}

	return stdoutBuf.String(), durationMs, nil, false
}
