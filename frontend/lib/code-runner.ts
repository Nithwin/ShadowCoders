// lib/code-runner.ts
import { api } from '@/lib/api';

export type ExecutionResult = {
  output: string | null;
  error: string | null;
  status: { id: number; description: string };
  time: number;
  memory: number;
  verdict?: string;
  testcasePassed?: number;
  testcaseTotal?: number;
  results?: Array<{
    input: string;
    expectedOutput: string;
    actualOutput: string;
    passed: boolean;
    error?: string;
  }>;
};

/**
 * Execute code via Go Backend Distributed Code Execution API (/student/code/execute)
 */
export async function runCode(
  code: string,
  language: string,
  input: string,
  testcases?: Array<{ input: string; expectedOutput: string }>
): Promise<ExecutionResult> {
  try {
    const response = await api.post('/student/code/execute', {
      code,
      language,
      stdin: input,
      testcases: testcases || [],
      timeoutSec: 5,
    });

    const result = response.data;

    let statusId = 3; // 3 = Accepted in Judge0 convention
    if (result.verdict === 'WRONG_ANSWER') statusId = 4;
    else if (result.verdict === 'TIME_LIMIT_EXCEEDED') statusId = 5;
    else if (result.verdict === 'COMPILATION_ERROR') statusId = 6;
    else if (result.verdict === 'RUNTIME_ERROR') statusId = 11;

    return {
      output: result.stdout || (result.results ? result.results.map((r: any) => r.actualOutput).join('\n') : null),
      error: result.stderr || (result.verdict !== 'ACCEPTED' ? result.verdict : null),
      status: { id: statusId, description: result.verdict || 'Accepted' },
      time: result.executionTimeMs || 0,
      memory: result.memoryUsageKb || 0,
      verdict: result.verdict,
      testcasePassed: result.testcasePassed,
      testcaseTotal: result.testcaseTotal,
      results: result.results,
    };
  } catch (err: any) {
    console.error("Server-side execution failed:", err);
    
    const errorMessage = err.response?.data?.error || err.message || "Execution failed";
    
    return {
      output: null,
      error: errorMessage,
      status: { id: 11, description: 'Runtime Error' },
      time: 0,
      memory: 0
    };
  }
}

export const workerManager = {
  terminate: () => {} 
};
