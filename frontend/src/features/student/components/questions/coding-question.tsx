'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Info } from 'lucide-react';
import { api } from '@/lib/api';
import { runCode } from '@/lib/code-runner';
import CodingQuestionPanel from '@/features/student/components/questions/coding/question-panel';
import EditorToolbar from '@/features/student/components/questions/coding/editor-toolbar';
import CodeEditor from '@/features/student/components/questions/coding/code-editor';
import TestResultsPanel from '@/features/student/components/questions/coding/test-results-panel';
import CodingFooter from '@/features/student/components/questions/coding/navigation-bar';
import type {
  CodingAnswerPayload,
  CodingRunResult,
  ExecutionMode,
  LanguageOption,
  QueueStatus,
  SavedCodingAnswer,
  TestCase,
  TestResult,
} from '@/features/student/components/questions/coding/types';

const LANGUAGES: LanguageOption[] = [
  { value: 'javascript', label: 'JavaScript', monacoLang: 'javascript' },
  { value: 'python', label: 'Python 3', monacoLang: 'python' },
  { value: 'java', label: 'Java', monacoLang: 'java' },
  { value: 'cpp', label: 'C++', monacoLang: 'cpp' },
  { value: 'c', label: 'C', monacoLang: 'c' },
  { value: 'csharp', label: 'C#', monacoLang: 'csharp' },
  { value: 'sql', label: 'SQL (SQLite)', monacoLang: 'sql' },
];

const MONACO_THEME = 'vs-dark';

type CodingQuestionProps = {
  questionId: string;
  prompt: string;
  starterCode?: string | null;
  testCases?: TestCase[];
  points: number;
  attemptId: string;
  answer?: SavedCodingAnswer;
  onChange: (answer: CodingAnswerPayload) => void;
  onNext?: () => void;
  onPrev?: () => void;
  canGoNext?: boolean;
  canGoPrev?: boolean;
  isLastQuestion?: boolean;
  onSubmit?: () => void;
  allowedLanguages?: string[] | null;
  reportButton?: React.ReactNode;
  sqlDdl?: string;
  config?: { forbiddenKeywords?: string; ddl?: string };
};

/**
 * Renders the coding workspace and owns its execution state: the question panel,
 * Monaco editor, run/submit actions, queue polling, and result display.
 *
 * @param props - Component props.
 * @param props.questionId - Identifier of the question being answered.
 * @param props.prompt - Markdown prompt for the question.
 * @param props.starterCode - Initial editor contents when no answer is saved.
 * @param props.testCases - Visible and hidden test cases for the question.
 * @param props.points - Points awarded for the question.
 * @param props.attemptId - Attempt used for run and response requests.
 * @param props.answer - Previously saved code and language restored on mount.
 * @param props.onChange - Called with debounced drafts and final submissions.
 * @param props.onNext - Advances to the next question.
 * @param props.onPrev - Returns to the previous question.
 * @param props.canGoNext - Whether forward navigation is allowed.
 * @param props.canGoPrev - Whether backward navigation is allowed.
 * @param props.isLastQuestion - Whether this is the final question in the section.
 * @param props.onSubmit - Provided by the parent to enable the navigation footer.
 * @param props.allowedLanguages - Languages permitted by the exam configuration.
 * @param props.reportButton - Optional question-report control.
 * @param props.sqlDdl - SQL schema rendered alongside the prompt.
 * @param props.config - Extra question configuration such as forbidden keywords.
 * @returns The coding question UI.
 */
export default function CodingQuestion({
  questionId,
  prompt,
  starterCode,
  testCases = [],
  points,
  attemptId,
  answer,
  onChange,
  onNext,
  onPrev,
  canGoNext = false,
  canGoPrev = false,
  isLastQuestion = false,
  onSubmit,
  allowedLanguages,
  reportButton,
  sqlDdl,
  config,
}: CodingQuestionProps) {
  const availableLanguages =
    allowedLanguages && allowedLanguages.length > 0
      ? LANGUAGES.filter((lang) => allowedLanguages.includes(lang.value))
      : LANGUAGES;

  const defaultLanguage =
    availableLanguages.length > 0
      ? answer?.language && availableLanguages.some((l) => l.value === answer.language)
        ? answer.language
        : availableLanguages[0].value
      : 'javascript';

  const [code, setCode] = useState(answer?.code || starterCode || '');
  const [language, setLanguage] = useState(defaultLanguage);
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [testResults, setTestResults] = useState<CodingRunResult | null>(null);
  const [output, setOutput] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [queueStatus, setQueueStatus] = useState<QueueStatus | null>(null);
  const [isEditorFullscreen, setIsEditorFullscreen] = useState(false);
  const [isSubmitMode, setIsSubmitMode] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [submitCooldown, setSubmitCooldown] = useState(0);
  const [showTestResults, setShowTestResults] = useState(true);
  const [isTestCasesExpanded, setIsTestCasesExpanded] = useState(false);
  const [executionMode, setExecutionMode] = useState<ExecutionMode>('SERVER');

  const isInitialMount = useRef(true);
  const previousQuestionIdRef = useRef<string>(questionId);
  const cooldownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const replayLogRef = useRef<Array<{ t: number; v: string }>>([]);
  const lastSnapshotTimeRef = useRef<number>(0);

  const monacoLanguage =
    availableLanguages.find((lang) => lang.value === language)?.monacoLang ||
    availableLanguages[0]?.monacoLang ||
    'javascript';

  useEffect(() => {
    if (previousQuestionIdRef.current !== questionId) {
      previousQuestionIdRef.current = questionId;
      setTestResults(null);
      setOutput('');
      setError('');
      setQueueStatus(null);
      setIsRunning(false);
      setIsSubmitting(false);
      setIsSubmitMode(false);

      if (answer?.code !== undefined) {
        setCode(answer.code);
      } else if (starterCode) {
        setCode(starterCode);
      } else {
        setCode('');
      }

      if (
        answer?.language !== undefined &&
        availableLanguages.some((l) => l.value === answer.language)
      ) {
        setLanguage(answer.language);
      } else {
        setLanguage(defaultLanguage);
      }

      setSubmitCooldown(0);
      if (cooldownIntervalRef.current) {
        clearInterval(cooldownIntervalRef.current);
        cooldownIntervalRef.current = null;
      }

      isInitialMount.current = true;
    }
  }, [
    questionId,
    answer?.code,
    answer?.language,
    starterCode,
    availableLanguages,
    defaultLanguage,
  ]);

  useEffect(() => {
    // Python, JavaScript, and Java run in the browser via the Wasm worker;
    // other languages fall back to server execution.
    if (['python', 'javascript', 'java'].includes(language)) {
      setExecutionMode('CLIENT');
    } else {
      setExecutionMode('SERVER');
    }
  }, [language]);

  // The saved answer may arrive after mount. Adopt it only before the user
  // starts editing so later server responses cannot overwrite their code.
  useEffect(() => {
    if (previousQuestionIdRef.current === questionId && isInitialMount.current && answer) {
      if (answer.code !== undefined && answer.code !== code) {
        setCode(answer.code);
      }
      if (answer.language !== undefined && answer.language !== language) {
        if (availableLanguages.some((l) => l.value === answer.language)) {
          setLanguage(answer.language);
        }
      }
      isInitialMount.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer?.code, answer?.language, availableLanguages]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (cooldownIntervalRef.current) {
        clearInterval(cooldownIntervalRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (submitCooldown > 0) {
      cooldownIntervalRef.current = setInterval(() => {
        setSubmitCooldown((prev) => {
          if (prev <= 1) {
            if (cooldownIntervalRef.current) {
              clearInterval(cooldownIntervalRef.current);
              cooldownIntervalRef.current = null;
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (cooldownIntervalRef.current) {
        clearInterval(cooldownIntervalRef.current);
        cooldownIntervalRef.current = null;
      }
    }

    return () => {
      if (cooldownIntervalRef.current) {
        clearInterval(cooldownIntervalRef.current);
        cooldownIntervalRef.current = null;
      }
    };
  }, [submitCooldown]);

  useEffect(() => {
    if (!isRunning) return;

    const fetchQueueStatus = async () => {
      try {
        const response = await api.get('/queue/status');
        setQueueStatus(response.data);
      } catch (err) {
        // Queue status is best-effort; never surface its failures to the user.
        if (process.env.NODE_ENV === 'development') {
          console.error('Failed to fetch queue status:', err);
        }
      }
    };

    fetchQueueStatus();
    const interval = setInterval(fetchQueueStatus, 5000);

    return () => clearInterval(interval);
  }, [isRunning]);

  const visibleTestCases = testCases.filter((tc) => !tc.isHidden);

  const toggleEditorFullscreen = () => {
    setIsEditorFullscreen((prev) => !prev);
  };

  const handleEditorChange = (value: string | undefined) => {
    const newCode = value || '';
    setCode(newCode);

    const now = Date.now();
    const lastSnapshot = replayLogRef.current[replayLogRef.current.length - 1];
    const timeDiff = now - lastSnapshotTimeRef.current;

    // Snapshot on the first edit, every two seconds, or after a large paste.
    if (
      replayLogRef.current.length === 0 ||
      timeDiff > 2000 ||
      (lastSnapshot && Math.abs(newCode.length - lastSnapshot.v.length) > 10)
    ) {
      replayLogRef.current.push({ t: now, v: newCode });
      lastSnapshotTimeRef.current = now;

      // Cap the replay log so long sessions cannot grow without bound.
      if (replayLogRef.current.length > 1000) {
        const first = replayLogRef.current[0];
        const last = replayLogRef.current.slice(-900);
        replayLogRef.current = [first, ...last];
      }
    }

    if (isInitialMount.current) {
      isInitialMount.current = false;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      const hasBlockedKeyword = checkForbiddenKeywords(newCode) !== null;
      onChange({
        code: newCode,
        language,
        replayLog: JSON.stringify(replayLogRef.current),
        // Keep local progress while preventing noisy forbidden-keyword 400s.
        skipServerSync: hasBlockedKeyword,
      });
    }, 1000);
  };

  const handleClearCode = useCallback(() => {
    const newCode = starterCode || '';
    setCode(newCode);
    setError('');
    setOutput('');
    setTestResults(null);
    setIsSubmitMode(false);
    isInitialMount.current = false;
    onChange({ code: newCode, language, skipServerSync: false });
  }, [starterCode, language, onChange]);

  const handleLanguageChange = (newLang: string) => {
    if (availableLanguages.some((l) => l.value === newLang)) {
      setLanguage(newLang);
      if (isInitialMount.current) {
        isInitialMount.current = false;
      }
      onChange({ code, language: newLang });
    }
  };

  const forbiddenKeywords = useMemo(() => {
    if (!config?.forbiddenKeywords) return [] as string[];
    return config.forbiddenKeywords
      .split(',')
      .map((k) => k.trim())
      .filter((k) => k.length > 0);
  }, [config?.forbiddenKeywords]);

  const codeByteSize = useMemo(() => new TextEncoder().encode(code).length, [code]);

  const checkForbiddenKeywords = useCallback(
    (codeToCheck: string): string | null => {
      if (forbiddenKeywords.length === 0) return null;

      const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      for (const keyword of forbiddenKeywords) {
        const escapedKeyword = escapeRegex(keyword);
        const boundaryPattern = /^[A-Za-z0-9_]+$/.test(keyword)
          ? `\\b${escapedKeyword}\\b`
          : escapedKeyword;
        const regex = new RegExp(boundaryPattern, 'i');
        if (regex.test(codeToCheck)) {
          return keyword;
        }
      }

      return null;
    },
    [forbiddenKeywords],
  );

  const blockedKeyword = useMemo(
    () => checkForbiddenKeywords(code),
    [checkForbiddenKeywords, code],
  );

  const handleRunCode = useCallback(async () => {
    if (!code.trim()) {
      setError('Please write some code before running.');
      return;
    }

    if (blockedKeyword) {
      return;
    }

    setIsRunning(true);
    setIsSubmitMode(false);
    setError('');
    setOutput('');
    setTestResults(null);

    try {
      if (executionMode === 'CLIENT') {
        try {
          const inputsToRun = showCustomInput
            ? [{ input: customInput, expectedOutput: '' }]
            : visibleTestCases;

          const results: TestResult[] = [];
          let totalPassed = 0;

          for (const testCase of inputsToRun) {
            const runResult = await runCode(code, language, testCase.input);

            const passed =
              !runResult.error &&
              (showCustomInput || runResult.output?.trim() === testCase.expectedOutput?.trim());

            if (passed) totalPassed++;

            results.push({
              input: testCase.input,
              expectedOutput: testCase.expectedOutput,
              actualOutput: runResult.output || '',
              passed: passed,
              status: runResult.status?.description || (passed ? 'Accepted' : 'Wrong Answer'),
              error: runResult.error || undefined,
            });
          }

          const finalResult: CodingRunResult = {
            passed: totalPassed,
            total: inputsToRun.length,
            testResults: results,
            message:
              totalPassed === inputsToRun.length
                ? 'All tests passed (Client Side)!'
                : 'Some tests failed.',
          };

          setTestResults(finalResult);
          setOutput(finalResult.message);
        } catch (clientErr) {
          console.error('Client execution failed, falling back to server...', clientErr);

          // Fall back to the server when the Wasm worker cannot run the code.
          const response = await api.post(`/student/attempts/${attemptId}/run-code`, {
            questionId,
            code,
            language,
            customInput: showCustomInput ? customInput : undefined,
          });
          setTestResults(response.data);
          setOutput(response.data.message || '');
        }
      } else {
        const response = await api.post(`/student/attempts/${attemptId}/run-code`, {
          questionId,
          code,
          language,
          customInput: showCustomInput ? customInput : undefined,
        });

        const result = response.data;
        setTestResults(result);
        setOutput(result.message || '');
      }
    } catch (err: unknown) {
      const requestError = err as { response?: { data?: { message?: string } } };
      if (process.env.NODE_ENV === 'development') {
        console.error('Error running code:', err);
      }
      setError(requestError.response?.data?.message || 'Failed to run code. Please try again.');
    } finally {
      setIsRunning(false);
    }
  }, [
    code,
    language,
    questionId,
    attemptId,
    showCustomInput,
    customInput,
    executionMode,
    visibleTestCases,
    blockedKeyword,
  ]);

  const handleSubmitCode = useCallback(async () => {
    if (!code.trim()) {
      setError('Please write some code before submitting.');
      return;
    }

    if (blockedKeyword) {
      return;
    }

    if (submitCooldown > 0) {
      setError(
        `Please wait ${submitCooldown} second${submitCooldown !== 1 ? 's' : ''} before submitting again.`,
      );
      return;
    }

    setIsSubmitting(true);
    setIsSubmitMode(true);
    setError('');
    setOutput('');

    try {
      // Hidden cases are only returned when the backend honours runAllTests;
      // the UI still hides their details if support is unavailable.
      const runResponse = await api.post(`/student/attempts/${attemptId}/run-code`, {
        questionId,
        code,
        language,
        runAllTests: true,
      });

      const runResult = runResponse.data;
      setTestResults(runResult);

      const passed = runResult.passed;
      const total = runResult.total;
      const failed = total - passed;

      if (passed === total) {
        setOutput(
          `✅ All ${total} test case${total !== 1 ? 's' : ''} passed! Your code has been submitted.`,
        );
      } else {
        setOutput(
          `⚠️ ${passed} test case${passed !== 1 ? 's' : ''} passed, ${failed} test case${failed !== 1 ? 's' : ''} failed. Your code has been submitted.`,
        );
      }

      onChange({
        code,
        language,
        passed,
        total,
        replayLog: JSON.stringify(replayLogRef.current),
      });

      await api.post(`/student/attempts/${attemptId}/responses`, {
        questionId,
        answer: {
          code: code.trim(),
          language: language,
          passed,
          total,
          replayLog: JSON.stringify(replayLogRef.current),
        },
      });
    } catch (err: unknown) {
      const requestError = err as { response?: { data?: { message?: string } } };
      const serverMessage = requestError.response?.data?.message || '';

      if (serverMessage.toLowerCase().includes('forbidden keyword')) {
        return;
      }

      if (process.env.NODE_ENV === 'development') {
        console.error('Error submitting code:', err);
      }

      // Persist the answer even if the test run failed so students do not lose work.
      try {
        onChange({ code, language, skipServerSync: false });
        await api.post(`/student/attempts/${attemptId}/responses`, {
          questionId,
          answer: {
            code: code.trim(),
            language: language,
            replayLog: JSON.stringify(replayLogRef.current),
          },
        });
        setError(
          'Failed to run tests, but your code has been saved. ' +
            (requestError.response?.data?.message || 'Please try running code manually.'),
        );
      } catch {
        setError(
          requestError.response?.data?.message || 'Failed to submit code. Please try again.',
        );
      }
    } finally {
      setIsSubmitting(false);
      // Client execution is fast enough for a short cooldown; server runs need
      // more time to absorb duplicate submissions.
      setSubmitCooldown(executionMode === 'LOCAL' || executionMode === 'CLIENT' ? 5 : 30);
    }
  }, [
    code,
    language,
    questionId,
    attemptId,
    onChange,
    submitCooldown,
    blockedKeyword,
    executionMode,
  ]);

  const editorWidth = isEditorFullscreen ? 100 : 50;
  const isSql = Boolean(sqlDdl);

  return (
    <div className="flex h-full overflow-hidden bg-gray-50">
      {!isEditorFullscreen && (
        <CodingQuestionPanel
          prompt={prompt}
          points={points}
          sqlDdl={sqlDdl}
          forbiddenKeywords={config?.forbiddenKeywords}
          testCases={visibleTestCases}
          isTestCasesExpanded={isTestCasesExpanded}
          isClientMode={executionMode === 'CLIENT'}
          onExpandTestCases={() => setIsTestCasesExpanded(true)}
          onCloseTestCases={() => setIsTestCasesExpanded(false)}
        />
      )}

      <div
        className="flex flex-col overflow-hidden bg-[#1e1e1e] shadow-lg transition-all duration-300 ease-out"
        style={{ width: `${editorWidth}%` }}
      >
        <EditorToolbar
          language={language}
          availableLanguages={availableLanguages}
          codeByteSize={codeByteSize}
          isEditorFullscreen={isEditorFullscreen}
          isRunning={isRunning}
          isSubmitting={isSubmitting}
          submitCooldown={submitCooldown}
          hasBlockedKeyword={Boolean(blockedKeyword)}
          hasCode={Boolean(code.trim())}
          isSql={isSql}
          onLanguageChange={handleLanguageChange}
          onToggleFullscreen={toggleEditorFullscreen}
          onClear={handleClearCode}
          onRun={handleRunCode}
          onSubmit={handleSubmitCode}
        />

        {queueStatus && queueStatus.queued > 0 && (
          <div className="bg-blue-900/30 border-b border-blue-700/50 px-4 py-2 flex items-center gap-2 text-xs text-blue-300 flex-shrink-0">
            <Info className="w-3.5 h-3.5" />
            <span>
              {queueStatus.queued} job{queueStatus.queued !== 1 ? 's' : ''} in queue
              {queueStatus.estimatedWaitTimeMs > 0 && (
                <> • Est. wait: {Math.ceil(queueStatus.estimatedWaitTimeMs / 1000)}s</>
              )}
            </span>
          </div>
        )}

        <CodeEditor
          value={code}
          language={language}
          monacoLanguage={monacoLanguage}
          theme={MONACO_THEME}
          onChange={handleEditorChange}
          showTestResults={showTestResults}
        />

        {showTestResults && (
          <TestResultsPanel
            testResults={testResults}
            error={error}
            output={output}
            isSubmitMode={isSubmitMode}
            showCustomInput={showCustomInput}
            customInput={customInput}
            onCustomInputChange={setCustomInput}
            onShowCustomInputChange={setShowCustomInput}
            onHide={() => setShowTestResults(false)}
          />
        )}

        <CodingFooter
          showTestResults={showTestResults}
          onShowResults={() => setShowTestResults(true)}
          onNext={onNext}
          onPrev={onPrev}
          canGoNext={canGoNext}
          canGoPrev={canGoPrev}
          onSubmit={onSubmit}
          isBusy={isRunning || isSubmitting}
        />
      </div>
    </div>
  );
}
