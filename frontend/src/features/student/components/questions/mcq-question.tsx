'use client';

import { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import QuestionPrompt from '@/features/student/components/questions/question-prompt';
import QuestionOptions from '@/features/student/components/questions/question-options';
import PanelResizeHandle from '@/features/student/components/questions/panel-resize-handle';

type Option = {
  id: string;
  text: string;
};

type MCQQuestionProps = {
  questionId: string;
  prompt: string;
  options: Option[];
  points: number;
  answer?: { chosenOptionIds: string[] };
  onChange: (answer: { chosenOptionIds: string[] }) => void;
  reportButton?: React.ReactNode;
};

/**
 * Renders a single-select multiple choice question with a resizable prompt panel
 * and answer list.
 *
 * @param props - Component props.
 * @param props.prompt - Question prompt text.
 * @param props.options - Answer options in display order.
 * @param props.answer - Previously selected options restored on mount.
 * @param props.onChange - Called with the newly selected option.
 * @param props.reportButton - Optional question-report control.
 * @returns The multiple choice question UI.
 */
export default function MCQQuestion({
  questionId,
  prompt,
  options,
  points,
  answer,
  onChange,
  reportButton,
}: MCQQuestionProps) {
  const [questionWidth, setQuestionWidth] = useState(50);
  const chosenOptionIds = answer?.chosenOptionIds || [];

  const selectOption = (optionId: string) => {
    onChange({ chosenOptionIds: [optionId] });
  };

  return (
    <div className="flex h-full overflow-hidden bg-gray-50">
      <div
        className="border-r border-gray-300 flex flex-col overflow-hidden bg-white shadow-lg transition-all"
        style={{ width: `${100 - questionWidth}%` }}
      >
        <div className="px-6 py-5 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <HelpCircle className="w-5 h-5 text-blue-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">Multiple Choice Question</h2>
            </div>
            <div className="flex items-center gap-3">
              {reportButton}
              <div className="px-4 py-2 bg-amber-100 text-amber-800 rounded-lg text-sm font-bold border border-amber-300 shadow-sm">
                {points} {points === 1 ? 'point' : 'points'}
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 custom-scrollbar bg-white">
          <QuestionPrompt prompt={prompt} />
        </div>
      </div>

      <PanelResizeHandle value={questionWidth} onChange={setQuestionWidth} />

      <div
        className="flex flex-col overflow-hidden bg-white shadow-lg transition-all"
        style={{ width: `${questionWidth}%` }}
      >
        <QuestionOptions
          options={options}
          chosenOptionIds={chosenOptionIds}
          onSelect={selectOption}
        />
      </div>
    </div>
  );
}
