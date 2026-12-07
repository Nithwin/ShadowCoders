'use client';

import { CheckCircle2 } from 'lucide-react';

type Option = {
  id: string;
  text: string;
};

type QuestionOptionsProps = {
  options: Option[];
  chosenOptionIds: string[];
  onSelect: (optionId: string) => void;
};

/**
 * Renders the single-select answer options and selection state shared by the
 * MCQ and listening question views.
 *
 * @param props - Component props.
 * @param props.options - Answer options in display order.
 * @param props.chosenOptionIds - Currently selected option identifiers.
 * @param props.onSelect - Called with the identifier of the clicked option.
 * @returns The options header and selectable list.
 */
export default function QuestionOptions({
  options,
  chosenOptionIds,
  onSelect,
}: QuestionOptionsProps) {
  return (
    <>
      <div className="bg-gradient-to-r from-gray-50 to-white px-6 py-5 border-b border-gray-200 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-blue-100 rounded-lg">
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <span className="text-sm font-bold text-gray-900">Select Your Answer</span>
        </div>
        {chosenOptionIds.length > 0 ? (
          <span className="text-sm font-semibold text-green-600 flex items-center gap-2 bg-green-50 px-3 py-1.5 rounded-lg border border-green-200">
            <CheckCircle2 className="w-4 h-4" />
            Answer Selected
          </span>
        ) : (
          <span className="text-sm font-semibold text-gray-500 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200">
            No answer selected
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5 custom-scrollbar">
        <div className="space-y-3">
          {options.map((option, index) => {
            const isSelected = chosenOptionIds.includes(option.id);
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onSelect(option.id)}
                className={`
                  w-full flex items-start justify-start p-5 rounded-xl border-2 cursor-pointer transition-all duration-200 text-left
                  ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50 shadow-md ring-2 ring-blue-200 hover:bg-blue-100'
                      : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50 hover:shadow-sm bg-white'
                  }
                `}
              >
                <div
                  className={`
                  flex items-center justify-center w-7 h-7 rounded-full border-2 mr-4 flex-shrink-0 transition-all mt-0.5
                  ${
                    isSelected
                      ? 'bg-blue-600 border-blue-600 shadow-sm'
                      : 'border-gray-300 bg-white'
                  }
                `}
                >
                  {isSelected && <div className="w-3.5 h-3.5 bg-white rounded-full" />}
                </div>
                <div className="flex-1 pt-0.5">
                  <span
                    className={`font-medium text-base leading-relaxed ${
                      isSelected ? 'text-gray-900' : 'text-gray-700'
                    }`}
                  >
                    <span className="font-bold text-blue-600 mr-3 text-lg">
                      {String.fromCharCode(65 + index)}.
                    </span>
                    {option.text}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
