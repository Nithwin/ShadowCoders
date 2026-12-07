/** A single test case attached to a coding question. */
export type TestCase = {
  input: string;
  expectedOutput: string;
  isHidden?: boolean;
};

/** The per-case result returned by the run-code endpoint or client runner. */
export type TestResult = {
  input: string;
  expectedOutput: string;
  actualOutput: string | null;
  passed: boolean;
  error?: string;
  status: string;
  /** One-based or zero-based position assigned by the backend, when present. */
  testCaseIndex?: number;
  isHidden?: boolean;
  errorType?: string;
};

/** Optional AI-generated complexity analysis returned with a run result. */
export type ComplexityAnalysis = {
  timeComplexity: string;
  spaceComplexity: string;
  explanation: string;
};

/** Aggregated result of running a coding answer against one or more cases. */
export type CodingRunResult = {
  passed: number;
  total: number;
  testResults: TestResult[];
  message: string;
  complexity?: ComplexityAnalysis;
};

/** Queue depth reported by the server while a submission is running. */
export type QueueStatus = {
  running: number;
  queued: number;
  estimatedWaitTimeMs: number;
};

/** Execution backend used for the current language. */
export type ExecutionMode = 'SERVER' | 'CLIENT' | 'LOCAL';

/** A selectable programming language and its Monaco language identifier. */
export type LanguageOption = {
  value: string;
  label: string;
  monacoLang: string;
};

/** Answer payload accepted by the coding question's `onChange` callback. */
export type CodingAnswerPayload = {
  code: string;
  language: string;
  passed?: number;
  total?: number;
  replayLog?: string;
  skipServerSync?: boolean;
};

/** Previously saved coding answer restored on mount. */
export type SavedCodingAnswer = {
  code?: string;
  language?: string;
};
