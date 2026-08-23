# 03 — Code Executor Service Plan

> **Service:** `code-executor/`  
> **Port:** `9090`  
> **Language:** Go  
> **Queue:** Redis (Asynq)  
> **Sandbox:** Docker SDK for Go  

---

## 🎯 Why a Separate Service?

The code execution service is isolated for critical architectural reasons:

| Problem | Solution |
|---|---|
| A runaway student program (infinite loop) could crash the whole server | Isolation prevents it from affecting the main API |
| Code execution is slow and CPU-heavy | Scale independently — run on multiple machines |
| Security: untrusted code should never run on the same process as auth/DB | Hard isolation via Docker containers |
| Load balancing: multiple college labs = multiple executor nodes | All executors connect to the same Redis queue |

### Multi-Node Load Balancing Architecture
```
College Lab 1 (4 cores) → code-executor :9090  ┐
College Lab 2 (8 cores) → code-executor :9090  ├─ All read from same Redis Queue
College Server (16 cores) → code-executor :9090┘
                  │
            Redis Queue (Asynq)
                  │
            Main Backend :8080 → sends jobs, waits for result
```
You can spin up as many code-executor instances as you have machines. Each one picks up jobs from the shared Redis queue automatically. This is natural horizontal scaling.

---

## 📁 Code Executor Folder Structure

```
code-executor/
├── cmd/
│   └── executor/
│       └── main.go          ← Entry point: starts HTTP + Asynq worker
├── internal/
│   ├── handler/
│   │   └── execute.go       ← HTTP POST /execute handler
│   ├── worker/
│   │   ├── processor.go     ← Asynq job processor: picks job, runs Docker, returns result
│   │   └── tasks.go         ← Task type definitions for Asynq queue
│   ├── sandbox/
│   │   └── docker.go        ← Docker SDK: create container, inject code, run, capture output
│   └── languages/
│       └── config.go        ← Per-language Docker image + compile command config
├── pkg/
│   ├── config/
│   │   └── config.go
│   ├── redis/
│   │   └── redis.go
│   └── logger/
│       └── zap.go
├── docker-images/           ← Custom minimal Docker images for each language
│   ├── python/Dockerfile
│   ├── java/Dockerfile
│   ├── cpp/Dockerfile
│   └── c/Dockerfile
├── .env.example
├── Dockerfile               ← Service Dockerfile
├── go.mod
└── go.sum
```

---

## ⚙️ How Code Execution Works (Step by Step)

```
Student submits code in browser
         │
         ▼
Backend POST /api/v1/execute/run
         │
         ▼
backend/internal/execution/client.go
  → Pushes job to Redis queue (via Asynq)
  → Waits for result (with timeout, e.g. 10 seconds)
         │
         ▼
code-executor worker picks up job from Redis
         │
         ▼
sandbox/docker.go:
  1. Pull language-specific image (python:3.11-slim, etc.)
  2. docker container create with resource limits:
     - CPU: 0.5 cores (--cpus=0.5)
     - Memory: 128MB (--memory=128m)
     - Network: disabled (--network=none)
     - Read-only filesystem: yes (--read-only)
     - Execution timeout: 5 seconds (killed after)
  3. Copy student code into container
  4. Run code against each test case
  5. Capture stdout / stderr / exit code
  6. Destroy container immediately
         │
         ▼
Worker pushes result back to Redis
         │
         ▼
Backend retrieves result → stores in Response table → returns to student
```

---

## 🌐 Supported Languages Configuration

```go
// code-executor/internal/languages/config.go
type LangConfig struct {
    Image      string   // Docker image
    Compile    []string // Compile command (nil for interpreted)
    Run        []string // Run command
    Extension  string   // File extension
}

var Supported = map[string]LangConfig{
    "python": {
        Image:     "python:3.11-slim",
        Compile:   nil,
        Run:       []string{"python3", "solution.py"},
        Extension: ".py",
    },
    "cpp": {
        Image:     "gcc:13-slim",
        Compile:   []string{"g++", "-O2", "-o", "solution", "solution.cpp"},
        Run:       []string{"./solution"},
        Extension: ".cpp",
    },
    "java": {
        Image:     "openjdk:21-slim",
        Compile:   []string{"javac", "Solution.java"},
        Run:       []string{"java", "Solution"},
        Extension: ".java",
    },
    "c": {
        Image:     "gcc:13-slim",
        Compile:   []string{"gcc", "-O2", "-o", "solution", "solution.c"},
        Run:       []string{"./solution"},
        Extension: ".c",
    },
}
```

---

## 📡 HTTP API (Direct Call Mode)

For simple single-machine setups, the backend can call the code-executor directly via HTTP:

### `POST /execute`
**Request:**
```json
{
  "language": "python",
  "code": "def solution(n):\n    return n * 2\n\nprint(solution(int(input())))",
  "testcases": [
    { "input": "5", "expected": "10" },
    { "input": "3", "expected": "6" }
  ],
  "timeout_sec": 5
}
```

**Response:**
```json
{
  "verdict": "ACCEPTED",
  "passed": 2,
  "total": 2,
  "runtime_ms": 142,
  "results": [
    { "input": "5", "expected": "10", "actual": "10", "status": "PASSED" },
    { "input": "3", "expected": "6",  "actual": "6",  "status": "PASSED" }
  ]
}
```

**Possible Verdicts:**
- `ACCEPTED` — All test cases passed
- `WRONG_ANSWER` — Output mismatch
- `TIME_LIMIT_EXCEEDED` — Container killed after timeout
- `RUNTIME_ERROR` — Non-zero exit code / crash
- `COMPILATION_ERROR` — Compile command failed

---

## 🔐 Security Layers

| Layer | Implementation |
|---|---|
| **No network access** | `--network=none` in Docker |
| **Read-only filesystem** | `--read-only` in Docker |
| **CPU cap** | `--cpus=0.5` |
| **Memory cap** | `--memory=128m --memory-swap=128m` |
| **PID limit** | `--pids-limit=50` (prevents fork bombs) |
| **Execution timeout** | Context timeout kills container after N seconds |
| **No host mounts** | Code only written to tmpfs inside container |
| **Non-root user** | Containers run as `nobody` user |

---

## 🚀 Kubernetes Scaling (Future)

When you need to handle 500+ concurrent code submissions (e.g., college-wide placement exam):

```yaml
# k8s/code-executor-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: code-executor
spec:
  replicas: 3          # Scale this number up during high-load exams
  selector:
    matchLabels:
      app: code-executor
  template:
    spec:
      containers:
      - name: code-executor
        image: exam-portal/code-executor:latest
        env:
        - name: REDIS_URL
          value: redis://redis-service:6379
        resources:
          requests:
            memory: "512Mi"
            cpu: "1000m"
          limits:
            memory: "2Gi"
            cpu: "4000m"
```

With Kubernetes HPA (Horizontal Pod Autoscaler), executor pods scale automatically based on Redis queue depth.
