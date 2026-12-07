'use client';

import { useState } from 'react';
import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { QType } from '@/types';
import {
  formatScore,
  renderInlineMarkdown,
  type AttemptResults,
  type QuestionResult,
} from '@/features/student/utils/results';

type ExamQuestion = NonNullable<AttemptResults['exam']['questions']>[number];

interface QuestionReviewProps {
  questions: ExamQuestion[];
  responses: QuestionResult[];
}

const FILTERS = [
  { key: 'all', label: 'All', icon: null },
  { key: 'correct', label: 'Correct', icon: CheckCircle2 },
  { key: 'incorrect', label: 'Incorrect', icon: XCircle },
  { key: 'partial', label: 'Partial', icon: AlertCircle },
  { key: 'unanswered', label: 'Unanswered', icon: null },
] as const;

type QuestionFilter = (typeof FILTERS)[number]['key'];

/**
 * Per-question review for a submitted attempt. Questions can be filtered by
 * outcome and expanded to reveal the student's answer and grader feedback.
 *
 * @param props - Component props.
 * @param props.questions - Exam questions in display order.
 * @param props.responses - Graded responses keyed by question ID.
 * @returns The filterable question review list.
 */
export function QuestionReview({ questions, responses }: QuestionReviewProps) {
  const [questionFilter, setQuestionFilter] = useState<QuestionFilter>('all');
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());

  const filteredQuestions = questions.filter((question) => {
    if (questionFilter === 'all') return true;

    const response = responses.find((r) => r.questionId === question.id);
    const qPoints = Number(question.points);
    const ePoints = response ? Number(response.earnedPoints || 0) : 0;

    if (questionFilter === 'correct') return response && ePoints === qPoints && qPoints > 0;
    if (questionFilter === 'incorrect') return response && ePoints === 0;
    if (questionFilter === 'partial') return response && ePoints > 0 && ePoints < qPoints;
    if (questionFilter === 'unanswered') return !response;

    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h2 className="text-xl font-bold text-foreground">Question Review</h2>

        <div className="flex flex-wrap gap-2">
          {FILTERS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setQuestionFilter(key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                questionFilter === key
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-secondary text-foreground border border-border hover:border-border hover:shadow-sm'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {Icon && <Icon className="w-4 h-4" />}
                {label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {filteredQuestions.map((question, index) => {
        const response = responses.find((r) => r.questionId === question.id);

        const qPoints = Number(question.points);
        const ePoints = response ? Number(response.earnedPoints || 0) : 0;
        const isCorrect = response && ePoints === qPoints && qPoints > 0;
        const isPartial = response && ePoints > 0 && ePoints < qPoints;
        const isNotAnswered = !response;
        const isFailed = response && ePoints === 0;

        const isExpanded = expandedQuestions.has(question.id);
        const toggleExpand = () => {
          const newExpanded = new Set(expandedQuestions);
          if (isExpanded) {
            newExpanded.delete(question.id);
          } else {
            newExpanded.add(question.id);
          }
          setExpandedQuestions(newExpanded);
        };

        return (
          <div
            key={question.id}
            className="bg-secondary rounded-lg border border-border shadow-sm overflow-hidden transition-all hover:shadow-md"
          >
            <button
              onClick={toggleExpand}
              className="w-full p-6 text-left hover:bg-muted transition-colors"
            >
              <div className="flex items-start gap-4">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg font-bold shrink-0 ${
                    isCorrect
                      ? 'bg-green-100 text-green-700'
                      : isPartial
                        ? 'bg-yellow-100 text-yellow-700'
                        : isNotAnswered
                          ? 'bg-muted text-muted-foreground'
                          : 'bg-red-100 text-red-700'
                  }`}
                >
                  {question.order || index + 1}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="text-xs font-semibold uppercase text-muted-foreground bg-muted px-2 py-1 rounded">
                      {question.type}
                    </span>
                    {isCorrect && (
                      <span className="text-xs font-semibold text-green-700 bg-green-100 px-2 py-1 rounded flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Correct
                      </span>
                    )}
                    {isPartial && (
                      <span className="text-xs font-semibold text-yellow-700 bg-yellow-100 px-2 py-1 rounded flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Partial
                      </span>
                    )}
                    {isFailed && (
                      <span className="text-xs font-semibold text-red-700 bg-red-100 px-2 py-1 rounded flex items-center gap-1">
                        <XCircle className="w-3 h-3" /> Incorrect
                      </span>
                    )}
                    {isNotAnswered && (
                      <span className="text-xs font-semibold text-muted-foreground bg-muted px-2 py-1 rounded">
                        Not Answered
                      </span>
                    )}
                  </div>

                  <div className="text-foreground font-medium mb-2">
                    {question.type === QType.CODING ? (
                      <div
                        dangerouslySetInnerHTML={{
                          __html: renderInlineMarkdown(question.prompt || ''),
                        }}
                      />
                    ) : (
                      question.prompt
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end pl-4 border-l border-border min-w-20">
                  <div
                    className={`text-2xl font-bold ${
                      isCorrect
                        ? 'text-green-600'
                        : isPartial
                          ? 'text-yellow-600'
                          : isNotAnswered
                            ? 'text-muted-foreground'
                            : 'text-red-600'
                    }`}
                  >
                    {formatScore(ePoints)}
                  </div>
                  <div className="text-xs font-semibold text-muted-foreground">
                    / {formatScore(qPoints)}
                  </div>
                </div>
              </div>
            </button>

            <div
              className={`transition-all duration-300 ease-in-out overflow-hidden ${
                isExpanded ? 'max-h-[2000px] opacity-100' : 'max-h-0 opacity-0'
              }`}
            >
              <div className="px-6 pb-6 pt-0 border-t border-border">
                <div className="mt-4">
                  <div className="bg-muted rounded-lg border border-border p-4">
                    <div className="text-xs font-semibold text-muted-foreground uppercase mb-3">
                      Your Answer
                    </div>
                    {!response ? (
                      <div className="text-muted-foreground italic">No answer submitted</div>
                    ) : (
                      <>
                        {question.type === QType.CODING ? (
                          <div className="relative">
                            <pre className="text-sm font-mono text-foreground bg-secondary p-4 rounded border border-border overflow-x-auto">
                              {response.answer?.code || '// No code submitted'}
                            </pre>
                            <div className="absolute top-2 right-2 px-2 py-1 bg-gray-800 text-white rounded text-xs font-mono">
                              {response.answer?.language || 'text'}
                            </div>
                          </div>
                        ) : question.type === QType.MCQ ? (
                          <div className="text-foreground font-medium bg-secondary p-3 rounded border border-border">
                            {response.answer?.chosenOptionIds?.length ? (
                              `Selected: ${response.answer.chosenOptionIds.join(', ')}`
                            ) : (
                              <span className="text-muted-foreground italic">
                                No option selected
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="text-foreground whitespace-pre-wrap bg-secondary p-3 rounded border border-border">
                            {response.answer?.textAnswer || response.answer?.text || (
                              <span className="text-muted-foreground italic">No answer</span>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {(response?.feedback || isFailed) && (
                    <div
                      className={`mt-4 rounded-lg p-4 text-sm ${
                        isCorrect
                          ? 'bg-green-50 text-green-900 border border-green-200'
                          : isPartial
                            ? 'bg-yellow-50 text-yellow-900 border border-yellow-200'
                            : 'bg-red-50 text-red-900 border border-red-200'
                      }`}
                    >
                      <div className="font-semibold mb-1">Feedback</div>
                      {response?.feedback || 'Incorrect answer.'}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
