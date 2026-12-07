# Code Execution

> Status: implemented inside the API process
> Runtime image: Python, Node.js, gcc, g++, OpenJDK

## Current Design

Code execution is handled by the Go API in `backend/internal/api/misc.go`. There is
no separate executor service in the current implementation.

The runner:

1. Creates a temporary directory for each request.
2. Writes the submitted source file.
3. Compiles the code when the language requires it.
4. Runs the binary or interpreter with a timeout.
5. Captures standard output, standard error, and compilation errors.
6. Removes the temporary directory.

## Supported Languages

| Language | Tool | Compilation |
| -------- | ---- | ----------- |
| Python | `python3` | Not required |
| JavaScript | `node` | Not required |
| C | `gcc` | Required |
| C++ | `g++` | Required |
| Java | `javac` and `java` | Required |

The Docker runtime installs all required tools.

## Endpoints

### Generic execution

`POST /api/v1/execution/run`

Request:

```json
{
  "code": "print(1 + 1)",
  "language": "python",
  "input": ""
}
```

Response:

```json
{
  "stdout": "2\n",
  "stderr": "",
  "compileOutput": "",
  "status": { "id": 3, "description": "Accepted" },
  "time": 12,
  "memory": 0
}
```

Status identifiers follow common judge conventions:

| ID | Meaning |
| -- | ------- |
| 3 | Accepted |
| 5 | Time limit exceeded |
| 6 | Compilation error |
| 11 | Runtime error |

### Attempt execution

`POST /api/v1/student/attempts/{attemptId}/run-code`

Request:

```json
{
  "questionId": "uuid",
  "code": "print(sum(map(int, input().split())))",
  "language": "python",
  "customInput": "1 2\n",
  "runAllTests": false
}
```

Response:

```json
{
  "passed": 1,
  "total": 1,
  "testResults": [
    {
      "input": "1 2\n",
      "expectedOutput": "3\n",
      "actualOutput": "3\n",
      "passed": true,
      "status": "Accepted"
    }
  ],
  "message": "All tests passed!"
}
```

The endpoint persists the latest submitted code in the response record. Visible
test cases are used by default. Hidden test cases are included when
`runAllTests` is true. A custom input runs a single ad-hoc case.

## Grading

- Output comparison trims surrounding whitespace.
- Points are awarded in proportion to passed test cases.
- Verdicts are `PASS`, `PARTIAL`, or `FAIL`.

## Security Limitations

The current runner is process-level isolation with a timeout. It prevents runaway
execution and caps most misuse, but it does not provide a kernel-level boundary.

Before exposing execution to untrusted users in production, run submissions in a
dedicated container or virtual machine with:

- A read-only root filesystem
- No network access
- CPU and memory limits
- A non-root user
- A strict wall-clock timeout
- Dropped Linux capabilities
- A separate host from the database

## Future Design

The recommended production evolution is a dedicated executor service:

```text
Go API --> job queue --> executor workers --> isolated sandbox
```

The API would submit jobs and poll or subscribe for results. The executor would
own all container lifecycle and resource limits, keeping the API process free of
untrusted code.

## Related Files

- `backend/internal/api/misc.go`
- `backend/internal/api/attempts.go`
- `backend/Dockerfile`
