import { QType } from '@/types';
import { type Question, Attempt } from '@/types/exam';
import MCQQuestion from '@/features/student/components/questions/mcq-question';
import CodingQuestion from '@/features/student/components/questions/coding-question';
import EssayQuestion from '@/features/student/components/questions/essay-question';
import ListeningQuestion from '@/features/student/components/questions/listening-question';
import SpeakingQuestion from '@/features/student/components/questions/speaking-question';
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
  allowedLanguages?: string[] | null; // Allowed programming languages from exam
  reportButton?: React.ReactNode;
}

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
  const isCodingQuestion = currentQuestion?.type === QType.CODING;
  const isEssayQuestion = currentQuestion?.type === QType.ESSAY;
  const isMCQQuestion = currentQuestion?.type === QType.MCQ;
  const isListeningQuestion = currentQuestion?.type === QType.LISTENING;
  const isSpeakingQuestion = currentQuestion?.type === QType.SPEAKING;

  return (
    <div
      className={`flex-1 flex flex-col overflow-hidden ${isCodingQuestion || isEssayQuestion || isMCQQuestion || isListeningQuestion || isSpeakingQuestion ? 'h-full' : 'overflow-y-auto'}`}
    >
      {!isCodingQuestion &&
        !isEssayQuestion &&
        !isMCQQuestion &&
        !isListeningQuestion &&
        !isSpeakingQuestion && (
          <QuestionHeader type={currentQuestion.type} points={currentQuestion.points} />
        )}

      <div
        className={`flex-1 ${isCodingQuestion || isEssayQuestion || isMCQQuestion || isListeningQuestion || isSpeakingQuestion ? 'flex flex-col h-full' : 'pb-24'}`}
      >
        {/* MCQ Question */}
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

        {/* Listening Question */}
        {currentQuestion.type === QType.LISTENING &&
          currentQuestion.options &&
          currentQuestion.mediaAsset &&
          (() => {
            const chosenOptionIds = answers[currentQuestion.id]?.chosenOptionIds;
            const config = currentQuestion.config as { maxListenCount?: number } | null | undefined;
            const maxListenCount = config?.maxListenCount;
            // Construct full URL - if it's already a full URL, use it; otherwise prepend API base URL
            const relativeUrl = currentQuestion.mediaAsset.url;
            const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000/api';
            // Remove '/api' from base URL if present since uploads are served at root level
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

        {/* Speaking Question */}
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

        {/* Coding & SQL Question */}
        {currentQuestion.type === QType.CODING && (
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
            allowedLanguages={
              // Check if it's an SQL question (CODING type with sql language and DDL config)
              currentQuestion.type === QType.CODING && (currentQuestion as any).config?.ddl
                ? ['sql']
                : allowedLanguages
            }
            reportButton={reportButton}
            sqlDdl={
              // Pass DDL if it's a CODING question with DDL config (SQL question)
              currentQuestion.type === QType.CODING && (currentQuestion as any).config?.ddl
                ? (currentQuestion as any).config.ddl
                : undefined
            }
            config={(currentQuestion as any).config}
          />
        )}

        {/* Essay Question */}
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

      {/* Navigation Buttons - Only show for MCQ and Listening questions */}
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
