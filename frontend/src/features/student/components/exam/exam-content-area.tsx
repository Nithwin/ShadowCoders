import { QType } from '@/types';
import { type Question, Attempt } from '@/types/exam';
import MCQQuestion from '@/features/student/components/questions/mcq-question';
import CodingQuestion from '@/features/student/components/questions/coding-question';
import EssayQuestion from '@/features/student/components/questions/essay-question';
import ListeningQuestion from '@/features/student/components/questions/listening-question';
import SpeakingQuestion from '@/features/student/components/questions/speaking-question';
import FillQuestion from '@/features/student/components/questions/fill-question';
import QuestionHeader from '@/features/student/components/exam/question-header';
import QuestionNavigationButtons from '@/features/student/components/exam/question-navigation-buttons';

type AnswerData = {
  chosenOptionIds?: string[];
  code?: string;
  language?: string;
  textAnswer?: string;
  text?: string;
  [key: string]: unknown;
};

interface ExamContentAreaProps {
  currentQuestion: Question;
  questions: Question[];
  currentQuestionIndex: number;
  answers: Record<string, AnswerData>;
  attemptId: string;
  isSubmitting: boolean;
  onAnswerChange: (questionId: string, answer: AnswerData) => void;
  onNavigateQuestion: (direction: 'next' | 'prev') => void;
  onSubmitExam: () => void;
  allowedLanguages?: string[] | null;
  reportButton?: React.ReactNode;
}

/**
 * Dispatches the visible question to its type-specific renderer and owns the
 * shared navigation footer. It also normalizes persisted answers (for example
 * essay text stored as `text`) into the shapes each question component expects.
 *
 * @param props - Component props.
 * @param props.currentQuestion - Question to render.
 * @param props.questions - All questions in the attempt, used for next/previous state.
 * @param props.currentQuestionIndex - Zero-based index of the visible question.
 * @param props.answers - Current answers keyed by question ID.
 * @param props.attemptId - Attempt ID forwarded to uploads and test runs.
 * @param props.isSubmitting - Disables navigation while the attempt is submitted.
 * @param props.onAnswerChange - Persists an answer for a question.
 * @param props.onNavigateQuestion - Moves to the next or previous question.
 * @param props.onSubmitExam - Submits the attempt from a question's own footer.
 * @param props.allowedLanguages - Languages the exam permits for coding questions.
 * @param props.reportButton - Optional report action rendered in the question UI.
 * @returns The question renderer and navigation footer.
 */
export default function ExamContentArea({
  currentQuestion,
  questions,
  currentQuestionIndex,
  answers,
  attemptId,
  isSubmitting,
  onAnswerChange,
  onNavigateQuestion,
  onSubmitExam,
  allowedLanguages,
  reportButton,
}: ExamContentAreaProps) {
  const isCodingQuestion =
    currentQuestion?.type === QType.CODING || currentQuestion?.type === QType.SQL;
  const isEssayQuestion = currentQuestion?.type === QType.ESSAY;
  const isMCQQuestion = currentQuestion?.type === QType.MCQ;
  const isListeningQuestion = currentQuestion?.type === QType.LISTENING;
  const isSpeakingQuestion = currentQuestion?.type === QType.SPEAKING;
  const isFillQuestion = currentQuestion?.type === QType.FILL;

  return (
    <div
      className={`flex-1 flex flex-col overflow-hidden ${isCodingQuestion || isEssayQuestion || isMCQQuestion || isListeningQuestion || isSpeakingQuestion || isFillQuestion ? 'h-full' : 'overflow-y-auto'}`}
    >
      {!isCodingQuestion &&
        !isEssayQuestion &&
        !isMCQQuestion &&
        !isListeningQuestion &&
        !isSpeakingQuestion &&
        !isFillQuestion && (
          <QuestionHeader type={currentQuestion.type} points={currentQuestion.points} />
        )}

      <div
        className={`flex-1 ${isCodingQuestion || isEssayQuestion || isMCQQuestion || isListeningQuestion || isSpeakingQuestion || isFillQuestion ? 'flex flex-col h-full' : 'pb-24'}`}
      >
        {currentQuestion.type === QType.MCQ &&
          currentQuestion.options &&
          (() => {
            const chosenOptionIds = answers[currentQuestion.id]?.chosenOptionIds;
            return (
              <MCQQuestion
                questionId={currentQuestion.id}
                prompt={currentQuestion.prompt || ''}
                options={currentQuestion.options}
                points={currentQuestion.points}
                answer={
                  chosenOptionIds && Array.isArray(chosenOptionIds)
                    ? { chosenOptionIds }
                    : undefined
                }
                onChange={(answer) => onAnswerChange(currentQuestion.id, answer)}
                reportButton={reportButton}
              />
            );
          })()}

        {currentQuestion.type === QType.LISTENING &&
          currentQuestion.options &&
          currentQuestion.mediaAsset &&
          (() => {
            const chosenOptionIds = answers[currentQuestion.id]?.chosenOptionIds;
            const config = currentQuestion.config as { maxListenCount?: number } | null | undefined;
            const maxListenCount = config?.maxListenCount;
            // Uploads are served from the API host root, not under `/api`.
            const relativeUrl = currentQuestion.mediaAsset.url;
            const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000/api';
            const baseUrl = apiBaseUrl.replace('/api', '');
            const audioUrl = relativeUrl.startsWith('http')
              ? relativeUrl
              : `${baseUrl}${relativeUrl.startsWith('/') ? '' : '/'}${relativeUrl}`;
            return (
              <ListeningQuestion
                questionId={currentQuestion.id}
                prompt={currentQuestion.prompt || ''}
                options={currentQuestion.options}
                points={currentQuestion.points}
                audioUrl={audioUrl}
                maxListenCount={maxListenCount}
                answer={
                  chosenOptionIds && Array.isArray(chosenOptionIds)
                    ? { chosenOptionIds }
                    : undefined
                }
                onChange={(answer) => onAnswerChange(currentQuestion.id, answer)}
              />
            );
          })()}

        {currentQuestion.type === QType.SPEAKING &&
          (() => {
            const answerData = answers[currentQuestion.id];
            const config = currentQuestion.config as { maxReattempts?: number } | null | undefined;
            const maxReattempts = config?.maxReattempts;
            return (
              <SpeakingQuestion
                questionId={currentQuestion.id}
                prompt={currentQuestion.prompt || ''}
                points={currentQuestion.points}
                attemptId={attemptId}
                maxDurationSec={currentQuestion.maxDurationSec || undefined}
                maxReattempts={maxReattempts}
                answer={
                  answerData?.audioAssetId
                    ? { audioAssetId: answerData.audioAssetId as string }
                    : undefined
                }
                onChange={(answer) => onAnswerChange(currentQuestion.id, answer)}
                onNext={() => onNavigateQuestion('next')}
                onPrev={() => onNavigateQuestion('prev')}
                canGoNext={currentQuestionIndex < questions.length - 1}
                canGoPrev={currentQuestionIndex > 0}
                isLastQuestion={currentQuestionIndex === questions.length - 1}
                onSubmit={onSubmitExam}
              />
            );
          })()}

        {(currentQuestion.type === QType.CODING || currentQuestion.type === QType.SQL) && (
          <CodingQuestion
            questionId={currentQuestion.id}
            prompt={currentQuestion.prompt || ''}
            starterCode={currentQuestion.starterCode}
            testCases={currentQuestion.testcases || []}
            points={currentQuestion.points}
            attemptId={attemptId}
            answer={answers[currentQuestion.id]}
            onChange={(answer) => onAnswerChange(currentQuestion.id, answer)}
            onNext={() => onNavigateQuestion('next')}
            onPrev={() => onNavigateQuestion('prev')}
            canGoNext={currentQuestionIndex < questions.length - 1}
            canGoPrev={currentQuestionIndex > 0}
            isLastQuestion={currentQuestionIndex === questions.length - 1}
            onSubmit={onSubmitExam}
            allowedLanguages={currentQuestion.type === QType.SQL ? ['sql'] : allowedLanguages}
            reportButton={reportButton}
            sqlDdl={
              currentQuestion.type === QType.SQL ? (currentQuestion as any).config?.ddl : undefined
            }
            config={(currentQuestion as any).config}
          />
        )}

        {currentQuestion.type === QType.FILL && (
          <FillQuestion
            questionId={currentQuestion.id}
            prompt={currentQuestion.prompt || ''}
            points={currentQuestion.points}
            answer={
              answers[currentQuestion.id]?.text
                ? { text: answers[currentQuestion.id].text as string }
                : undefined
            }
            onChange={(answer) => onAnswerChange(currentQuestion.id, answer)}
            reportButton={reportButton}
          />
        )}

        {currentQuestion.type === QType.ESSAY &&
          (() => {
            const answerData = answers[currentQuestion.id];
            const textAnswer = answerData?.textAnswer || answerData?.text || '';
            return (
              <EssayQuestion
                questionId={currentQuestion.id}
                prompt={currentQuestion.prompt || ''}
                wordLimit={currentQuestion.wordLimit}
                points={currentQuestion.points}
                attemptId={attemptId}
                answer={textAnswer ? { textAnswer } : undefined}
                onChange={(answer) => onAnswerChange(currentQuestion.id, answer)}
                onNext={() => onNavigateQuestion('next')}
                onPrev={() => onNavigateQuestion('prev')}
                canGoNext={currentQuestionIndex < questions.length - 1}
                canGoPrev={currentQuestionIndex > 0}
                isLastQuestion={currentQuestionIndex === questions.length - 1}
                onSubmit={onSubmitExam}
                reportButton={reportButton}
              />
            );
          })()}
      </div>

      {!isCodingQuestion && !isEssayQuestion && !isSpeakingQuestion && (
        <QuestionNavigationButtons
          currentQuestionIndex={currentQuestionIndex}
          totalQuestions={questions.length}
          isSubmitting={isSubmitting}
          onPrevious={() => onNavigateQuestion('prev')}
          onNext={() => onNavigateQuestion('next')}
        />
      )}
    </div>
  );
}
