'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { type QType } from '@/types';
import ExamHeader from '@/features/student/components/exam/exam-header';
import ExamErrorScreen from '@/features/student/components/exam/exam-error-screen';
import ExamLoadingScreen from '@/features/student/components/exam/exam-loading-screen';
import ExamErrorDisplay from '@/features/student/components/exam/exam-error-display';
import { calculateAnsweredCount } from '@/utils/exam-calculations';
import {
  getFilteredQuestions,
  getEssayQuestions,
  getCurrentSectionType,
} from '@/utils/exam-question-utils';
import { useExamAttemptData } from '@/hooks/use-exam-attempt-data';
import { useAnswerManagement } from '@/hooks/use-answer-management';
import { useFullscreenManagement } from '@/hooks/use-fullscreen-management';
import { useExamSubmission } from '@/hooks/use-exam-submission';
import { useCheatingPrevention } from '@/hooks/use-cheating-prevention';
import { useExamSocket } from '@/hooks/use-exam-socket';
import { useSectionNavigation } from '@/hooks/use-section-navigation';
import { useQuestionNavigation } from '@/hooks/use-question-navigation';
import { useEyeHeadTracking } from '@/hooks/use-eye-head-tracking';
import { EyeTrackingMonitor } from '@/features/student/components/eye-tracking-monitor';
import { useExtensionSecurity } from '@/hooks/use-extension-security';
import { useViolationNotifications } from '@/providers/violation-notification-context';
import { useKeyboardViolationDetection } from '@/features/student/hooks/use-keyboard-violation-detection';
import { useDynamicExamQuestion } from '@/features/student/hooks/use-dynamic-exam-question';
import { useExamAttemptSocket } from '@/features/student/hooks/use-exam-attempt-socket';
import { useAttemptAnswerHydration } from '@/features/student/hooks/use-attempt-answer-hydration';
import { AttemptOverlays } from './_components/attempt-overlays';
import { AttemptQuestionArea } from './_components/attempt-question-area';

/**
 * Full-screen exam attempt. It hydrates saved answers, tracks activity over the
 * socket, enforces fullscreen and keyboard rules, and renders the section
 * navigation, question content, and proctoring monitor.
 *
 * @returns The exam attempt page.
 */
export default function ExamAttemptPage() {
  const params = useParams();
  const router = useRouter();
  const attemptId = params?.attemptId as string;
  const containerRef = useRef<HTMLDivElement>(null);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [reportedQuestions, setReportedQuestions] = useState<Set<string>>(new Set());
  const [showKeyboardViolation, setShowKeyboardViolation] = useState(false);
  const [proctoringInitialized, setProctoringInitialized] = useState(false);
  const [showProctoringDialog, setShowProctoringDialog] = useState(false);
  const { addViolation, removeViolation } = useViolationNotifications();

  const {
    attempt,
    questions,
    isLoading,
    error: fetchError,
    formatAnswersForStorage,
    storageKey,
    setQuestions,
  } = useExamAttemptData(attemptId);

  const strictMonitoringEnabled =
    attempt?.exam?.maxTabSwitches !== null && attempt?.exam?.maxTabSwitches !== undefined;
  // Detection runs as a side effect even though its result is currently unused.
  useExtensionSecurity(strictMonitoringEnabled);

  const { answers, handleAnswerChange, updateAnswers, clearLocalStorage } =
    useAnswerManagement(attemptId);

  const exitFullscreenRef = useRef<(() => Promise<void>) | null>(null);
  const isFullscreenRef = useRef<boolean>(false);
  const hasEnteredFullscreenRef = useRef(false);

  const { emitActivity, socket } = useExamSocket({
    examId: attempt?.exam?.id || '',
    attemptId: attemptId,
  });

  const {
    isSubmitting,
    error: submissionError,
    handleSubmitExam,
    setError: setSubmissionError,
  } = useExamSubmission(
    attempt,
    questions,
    answers,
    attemptId,
    clearLocalStorage,
    exitFullscreenRef,
    isFullscreenRef,
    undefined,
    () => {
      emitActivity({
        status: 'submitted',
        answeredCount: questions.length,
        timeSpent: attempt?.startedAt
          ? Math.floor((new Date().getTime() - new Date(attempt.startedAt).getTime()) / 1000)
          : 0,
        currentQuestionIndex: questions.length - 1,
      });
    },
  );

  const handleForceSubmit = useCallback(() => {
    handleSubmitExam(true, 'Force submitted by admin due to keyboard violation');
  }, [handleSubmitExam]);

  useExamAttemptSocket({
    socket,
    attempt,
    attemptId,
    setQuestions,
    setReportedQuestions,
    removeViolation,
    setShowKeyboardViolation,
    onForceSubmit: handleForceSubmit,
  });

  useEffect(() => {
    if (questions.length > 0) {
      const initialReported = new Set<string>();
      questions.forEach((q) => {
        if ((q as any).isReported) {
          initialReported.add(q.id);
        }
      });
      setReportedQuestions(initialReported);
    }
  }, [questions]);

  const { selectedSectionId, sectionsWithQuestions, handleSectionChange } = useSectionNavigation(
    attempt,
    questions,
    currentQuestionIndex,
    setCurrentQuestionIndex,
    answers,
  );

  const { navigateQuestion, handleQuestionClick } = useQuestionNavigation(
    questions,
    currentQuestionIndex,
    setCurrentQuestionIndex,
    selectedSectionId,
    attempt,
    answers,
  );

  const { isDynamicMode, isFetchingNext, fetchNextDynamicQuestion } = useDynamicExamQuestion({
    attempt,
    questions,
    setQuestions,
    isLoading,
    setCurrentQuestionIndex,
    handleSubmitExam,
  });

  const handleNavigateQuestionWrapped = (direction: 'next' | 'prev') => {
    if (isDynamicMode && direction === 'next') {
      if (currentQuestionIndex === questions.length - 1) {
        fetchNextDynamicQuestion();
        return;
      }
    }
    navigateQuestion(direction);
  };

  const handleAutoSubmit = (reason: string) => {
    handleSubmitExam(true, reason);
  };

  const {
    isFullscreen,
    fullscreenWarning: fullscreenWarningState,
    enterFullscreen,
    exitFullscreen,
  } = useFullscreenManagement(
    containerRef,
    attempt,
    handleAutoSubmit,
    isSubmitting,
    strictMonitoringEnabled,
  );

  useEffect(() => {
    exitFullscreenRef.current = exitFullscreen;
    isFullscreenRef.current = isFullscreen;
  }, [exitFullscreen, isFullscreen]);

  useKeyboardViolationDetection({
    attempt,
    attemptId,
    socket,
    strictMonitoringEnabled,
    showKeyboardViolation,
    setShowKeyboardViolation,
    addViolation,
    removeViolation,
  });

  const { warningCount, fullscreenWarning: cheatingWarning } = useCheatingPrevention(
    strictMonitoringEnabled ? attempt : null,
    handleAutoSubmit,
    attempt?.exam?.maxTabSwitches ?? null,
  );

  const {
    isTracking,
    cameraPermission,
    violationCount: eyeViolationCount,
    showWarning: showEyeWarning,
    warningMessage: eyeWarningMessage,
    videoRef,
    canvasRef,
  } = useEyeHeadTracking({
    attemptId: attemptId,
    enabled:
      !!attempt &&
      attempt.status === 'IN_PROGRESS' &&
      (attempt.exam.enableProctoring ?? false) &&
      proctoringInitialized,
    warningThreshold: 3,
  });

  useEffect(() => {
    console.log('Proctoring dialog check:', {
      attempt: !!attempt,
      enableProctoring: attempt?.exam?.enableProctoring,
      proctoringInitialized,
      showProctoringDialog,
      status: attempt?.status,
    });

    if (
      attempt &&
      attempt.status === 'IN_PROGRESS' &&
      attempt.exam?.enableProctoring &&
      !proctoringInitialized &&
      !showProctoringDialog
    ) {
      console.log('Showing proctoring dialog - requesting camera permission');
      setShowProctoringDialog(true);
    }
  }, [attempt, attempt?.exam?.enableProctoring, proctoringInitialized, showProctoringDialog]);

  const answeredCount = calculateAnsweredCount(questions, answers);

  useEffect(() => {
    if (!attempt || questions.length === 0) return;

    const timeSpent = attempt.startedAt
      ? Math.floor((new Date().getTime() - new Date(attempt.startedAt).getTime()) / 1000)
      : 0;

    const currentQ = questions[currentQuestionIndex];
    const currentSectionIdToUse = selectedSectionId || currentQ?.sectionId;
    const currentSectionType = getCurrentSectionType(currentSectionIdToUse, attempt, questions);
    const filtered = getFilteredQuestions(questions, currentSectionIdToUse, currentSectionType);
    const currentFilteredIndex = currentQ ? filtered.findIndex((q) => q.id === currentQ.id) : 0;

    emitActivity({
      currentQuestionIndex: currentFilteredIndex >= 0 ? currentFilteredIndex : 0,
      answeredCount,
      timeSpent,
      status: attempt.status === 'IN_PROGRESS' ? 'active' : 'submitted',
      currentSection: selectedSectionId || undefined,
    });
  }, [currentQuestionIndex, answeredCount, selectedSectionId, attempt, questions, emitActivity]);

  const error = fetchError || submissionError;

  const handleTimeUp = () => {
    handleSubmitExam(true);
  };

  const handleSubmitExamClick = () => {
    try {
      handleSubmitExam(false);
    } catch (err) {
      if (process.env.NODE_ENV === 'development') {
        console.error('Error in handleSubmitExamClick:', err);
      }
      setSubmissionError('An error occurred when trying to submit. Please try again.');
    }
  };

  useAttemptAnswerHydration({
    attempt,
    questions,
    storageKey,
    formatAnswersForStorage,
    updateAnswers,
  });

  useEffect(() => {
    if (isFullscreen) {
      hasEnteredFullscreenRef.current = true;
    } else if (hasEnteredFullscreenRef.current) {
      // Leaving fullscreen does not auto-submit; the student must re-enter.
      setProctoringInitialized(false);
    }
  }, [isFullscreen, attempt?.status, isSubmitting]);

  if (isLoading) {
    return <ExamLoadingScreen />;
  }

  if (error && !attempt) {
    return <ExamErrorScreen error={error} />;
  }

  if (!attempt || questions.length === 0) {
    return null;
  }

  const currentSectionId =
    selectedSectionId || questions[currentQuestionIndex]?.sectionId || undefined;

  let currentSectionType: QType | undefined;
  if (selectedSectionId) {
    const selectedSectionQuestions = questions.filter((q) => q.sectionId === selectedSectionId);
    currentSectionType =
      selectedSectionQuestions.length > 0 ? selectedSectionQuestions[0].type : undefined;
  } else {
    currentSectionType = getCurrentSectionType(currentSectionId, attempt, questions);
  }

  const filteredQuestions = getFilteredQuestions(questions, currentSectionId, currentSectionType);
  const currentQuestion = questions[currentQuestionIndex];
  const essayQuestions = getEssayQuestions(filteredQuestions, questions);

  const essayAnswers = essayQuestions.reduce(
    (acc, eq) => {
      acc[eq.id] = answers[eq.id] || {};
      return acc;
    },
    {} as Record<string, { textAnswer?: string }>,
  );

  const showFullscreenRequirement =
    strictMonitoringEnabled && attempt?.status === 'IN_PROGRESS' && !isFullscreen && !isSubmitting;

  const showFullscreenWarning = fullscreenWarningState || cheatingWarning;

  const handleReportQuestion = (questionId: string) => {
    setReportedQuestions((prev) => new Set(prev).add(questionId));
  };

  return (
    <div
      ref={containerRef}
      className="h-screen overflow-hidden bg-gray-50 text-gray-900 flex flex-col"
    >
      <AttemptOverlays
        attemptId={attemptId}
        showKeyboardViolation={showKeyboardViolation}
        onViolationResolved={() => {
          setShowKeyboardViolation(false);
          removeViolation(attemptId);
        }}
        warningCount={warningCount}
        showFullscreenWarning={showFullscreenWarning}
        maxTabSwitches={attempt?.exam?.maxTabSwitches}
        showFullscreenRequirement={showFullscreenRequirement}
        onEnterFullscreen={enterFullscreen}
        showProctoringDialog={showProctoringDialog}
        enableProctoring={attempt?.exam?.enableProctoring}
        onProctoringReady={() => {
          setProctoringInitialized(true);
          setShowProctoringDialog(false);
        }}
        onProctoringCancel={() => {
          handleSubmitExam(true, 'Exam cancelled - camera permission denied');
          router.push(`/student/attempts/${attemptId}/results`);
        }}
      />

      <div className={showFullscreenRequirement ? 'pointer-events-none opacity-50' : ''}>
        <ExamHeader
          examTitle={attempt.exam.title}
          currentQuestionIndex={currentQuestionIndex}
          totalQuestions={questions.length}
          answeredCount={answeredCount}
          durationMins={attempt.exam.durationMins}
          startedAt={attempt.startedAt}
          status={attempt.status}
          isFullscreen={isFullscreen}
          isSubmitting={isSubmitting}
          onEnterFullscreen={enterFullscreen}
          onSubmitExam={handleSubmitExamClick}
          onTimeUp={handleTimeUp}
          currentQuestionType={currentQuestion?.type}
          essayQuestions={essayQuestions}
          onEssayQuestionClick={(index) => setCurrentQuestionIndex(index)}
          essayAnswers={essayAnswers}
          sections={sectionsWithQuestions}
          currentSectionId={selectedSectionId || currentQuestion?.sectionId}
          onSectionChange={handleSectionChange}
          questions={questions}
          answers={answers}
        />
      </div>

      {error && <ExamErrorDisplay error={error} />}

      <AttemptQuestionArea
        isDynamicMode={isDynamicMode}
        questions={questions}
        sections={sectionsWithQuestions}
        filteredQuestions={filteredQuestions}
        currentQuestion={currentQuestion}
        currentQuestionIndex={currentQuestionIndex}
        answers={answers}
        selectedSectionId={selectedSectionId}
        attemptId={attemptId}
        examId={attempt?.exam?.id || ''}
        isSubmitting={isSubmitting}
        isFetchingNext={isFetchingNext}
        showFullscreenRequirement={showFullscreenRequirement}
        allowedLanguages={attempt?.exam?.allowedLanguages}
        reportedQuestions={reportedQuestions}
        onQuestionClick={handleQuestionClick}
        onSectionChange={(sectionId) => {
          handleSectionChange(sectionId);
        }}
        onAnswerChange={handleAnswerChange}
        onNavigateQuestion={handleNavigateQuestionWrapped}
        onSubmitExam={handleSubmitExamClick}
        onReportQuestion={handleReportQuestion}
      />

      {attempt.status === 'IN_PROGRESS' &&
        attempt.exam.enableProctoring &&
        proctoringInitialized && (
          <EyeTrackingMonitor
            isTracking={isTracking}
            cameraPermission={cameraPermission}
            violationCount={eyeViolationCount}
            showWarning={showEyeWarning}
            warningMessage={eyeWarningMessage}
            videoRef={videoRef}
            canvasRef={canvasRef}
          />
        )}
    </div>
  );
}
