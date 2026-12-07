// lib/code-runner.ts
import { api } from '@/lib/api';

/** Result of executing a code submission on the server. */
export type ExecutionResult = {
  output: string | null;
  error: string | null;
  status: { id: number; description: string };
  time: number;
  memory: number;
};

/**
 * Executes code through the server-side runner.
 *
 * @param code - Source code to execute.
 * @param language - Language identifier understood by the runner.
 * @param input - Standard input passed to the program.
 * @returns Normalized stdout/stderr, status, time, and memory usage. Network
 * and server failures are returned as a generic runtime error instead of being
 * thrown.
 */
export async function runCode(
  code: string,
  language: string,
  input: string,
): Promise<ExecutionResult> {
  try {
    const response = await api.post('/execution/run', {
      code,
      language,
      input,
    });

    const result = response.data;

    return {
      output: result.stdout || null,
      error: result.stderr || result.compileOutput || result.error || null,
      status: result.status,
      time: result.time,
      memory: result.memory,
    };
  } catch (err: any) {
    console.error('Server-side execution failed:', err);

    // Handle network or server errors
    const errorMessage = err.response?.data?.error?.message || err.message || 'Execution failed';

    return {
      output: null,
      error: errorMessage,
      status: { id: 11, description: 'Runtime Error' }, // 11 is often generic/internal error
      time: 0,
      memory: 0,
    };
  }
}

/**
 * Stub retained for callers that still reference the deprecated client-side
 * worker manager. Execution now happens on the server.
 */
export const workerManager = {
  terminate: () => {},
};
