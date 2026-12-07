'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AlertCircle, Code, Database, Info } from 'lucide-react';
import SchemaVisualization from '@/features/student/components/schema-visualization';
import SampleTestCases from '@/features/student/components/questions/coding/sample-test-cases';
import TestCasesModal from '@/features/student/components/questions/coding/test-cases-modal';
import type { TestCase } from '@/features/student/components/questions/coding/types';

type CodingQuestionPanelProps = {
  prompt: string;
  points: number;
  sqlDdl?: string;
  forbiddenKeywords?: string;
  testCases: TestCase[];
  isTestCasesExpanded: boolean;
  isClientMode: boolean;
  onExpandTestCases: () => void;
  onCloseTestCases: () => void;
};

/**
 * Renders the left-hand coding question panel: title and score, forbidden
 * keyword warning, Markdown prompt, optional SQL schema, sample test cases, and
 * the expanded test case modal.
 *
 * @param props - Component props.
 * @param props.prompt - Markdown prompt for the question.
 * @param props.points - Points awarded for the question.
 * @param props.sqlDdl - Optional SQL schema rendered as table diagrams.
 * @param props.forbiddenKeywords - Comma-separated restricted keywords.
 * @param props.testCases - Visible (non-hidden) test cases.
 * @param props.isTestCasesExpanded - Whether the expanded modal is open.
 * @param props.isClientMode - Whether the current language runs in the browser.
 * @param props.onExpandTestCases - Opens the expanded test case modal.
 * @param props.onCloseTestCases - Closes the expanded test case modal.
 * @returns The question panel.
 */
export default function CodingQuestionPanel({
  prompt,
  points,
  sqlDdl,
  forbiddenKeywords,
  testCases,
  isTestCasesExpanded,
  isClientMode,
  onExpandTestCases,
  onCloseTestCases,
}: CodingQuestionPanelProps) {
  return (
    <div className="border-r border-gray-300 flex flex-col overflow-hidden bg-white shadow-lg transition-all w-1/2">
      <div className="px-6 py-5 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${sqlDdl ? 'bg-purple-100' : 'bg-blue-100'}`}>
              {sqlDdl ? (
                <Database className="w-5 h-5 text-purple-600" />
              ) : (
                <Code className="w-5 h-5 text-blue-600" />
              )}
            </div>
            <h2 className="text-xl font-bold text-gray-900">
              {sqlDdl ? 'SQL Question' : 'Coding Question'}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                isClientMode ? 'bg-purple-50 text-purple-700 border-purple-200' : 'hidden'
              }`}
              title="Running in Browser (Wasm)"
            >
              <div className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
              Client Mode
            </div>

            <div className="px-4 py-2 bg-amber-100 text-amber-800 rounded-lg text-sm font-bold border border-amber-300 shadow-sm">
              {points} {points === 1 ? 'point' : 'points'}
            </div>
          </div>
        </div>
      </div>

      {forbiddenKeywords && (
        <div className="px-6 py-3 bg-red-50 border-b border-red-100 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-red-800">
            <span className="font-bold">Restricted Keywords: </span>
            <span className="font-mono font-bold ml-1 bg-red-100 px-1.5 py-0.5 rounded text-red-700">
              {forbiddenKeywords
                .split(',')
                .map((k) => k.trim())
                .filter((k) => k.length > 0)
                .join(', ')}
            </span>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-6 py-6 custom-scrollbar bg-white">
        <div className="text-gray-900 leading-relaxed text-base">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1: ({ node, ...props }) => (
                <h1 className="text-2xl font-bold text-gray-900 mt-8 mb-5" {...props} />
              ),
              h2: ({ node, ...props }) => (
                <h2 className="text-xl font-bold text-gray-900 mt-7 mb-4" {...props} />
              ),
              h3: ({ node, ...props }) => (
                <h3 className="text-lg font-semibold text-gray-900 mt-6 mb-3" {...props} />
              ),
              p: ({ node, ...props }) => (
                <p className="text-gray-900 leading-relaxed mb-4" {...props} />
              ),
              code(props) {
                const { children, className, node, ...rest } = props;
                const match = /language-(\w+)/.exec(className || '');
                const isInline = !match && !String(children).includes('\n');

                if (isInline) {
                  return (
                    <code
                      {...rest}
                      className="bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded text-sm font-mono border border-blue-100 align-middle inline-block mx-0.5"
                      style={{
                        whiteSpace: 'normal',
                        wordBreak: 'break-word',
                      }}
                    >
                      {children}
                    </code>
                  );
                }

                return (
                  <code {...rest} className="bg-transparent text-inherit p-0 border-none">
                    {children}
                  </code>
                );
              },
              pre: ({ node, ...props }) => (
                <div className="my-5 rounded-lg overflow-hidden border border-gray-200 bg-white shadow-sm">
                  <pre
                    {...props}
                    className="p-4 overflow-x-auto text-gray-800 text-sm font-mono m-0 bg-white"
                  />
                </div>
              ),
              ul: ({ node, ...props }) => (
                <ul
                  className="list-disc list-inside space-y-2 mb-4 text-gray-900 pl-4"
                  {...props}
                />
              ),
              ol: ({ node, ...props }) => (
                <ol
                  className="list-decimal list-inside space-y-2 mb-4 text-gray-900 pl-4"
                  {...props}
                />
              ),
              li: ({ node, ...props }) => <li className="text-gray-900 pl-1 mb-1" {...props} />,
              blockquote: ({ node, ...props }) => (
                <blockquote
                  className="border-l-4 border-blue-300 pl-4 italic text-gray-700 my-4 bg-blue-50/50 py-3 rounded-r"
                  {...props}
                />
              ),
              table: ({ node, ...props }) => (
                <div className="overflow-x-auto my-5 border border-gray-200 rounded-lg shadow-sm">
                  <table className="min-w-full divide-y divide-gray-200" {...props} />
                </div>
              ),
              thead: ({ node, ...props }) => <thead className="bg-gray-50" {...props} />,
              th: ({ node, ...props }) => (
                <th
                  className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider"
                  {...props}
                />
              ),
              td: ({ node, ...props }) => (
                <td
                  className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 border-t border-gray-100"
                  {...props}
                />
              ),
              a: ({ node, ...props }) => (
                <a
                  className="text-blue-600 hover:text-blue-800 underline font-medium transition-colors"
                  {...props}
                />
              ),
            }}
          >
            {prompt}
          </ReactMarkdown>
        </div>

        {sqlDdl && (
          <div className="mt-8">
            <SchemaVisualization ddl={sqlDdl} />
          </div>
        )}

        <SampleTestCases testCases={testCases} onExpand={onExpandTestCases} />

        {isTestCasesExpanded && <TestCasesModal testCases={testCases} onClose={onCloseTestCases} />}

        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="p-1.5 bg-blue-100 rounded-lg flex-shrink-0 mt-0.5">
              <Info className="w-5 h-5 text-blue-600" />
            </div>
            <div className="text-sm text-blue-900">
              <p className="font-bold mb-3 text-base">💡 Important Notes:</p>
              <ul className="list-disc list-inside space-y-2 text-sm">
                <li>
                  <strong>{sqlDdl ? 'Run Query' : 'Run Code'}:</strong> Tests your{' '}
                  {sqlDdl ? 'query' : 'code'} with sample test cases and shows detailed results
                </li>
                <li>
                  <strong>Submit:</strong> Runs ALL test cases (including hidden ones) and shows
                  only pass/fail summary
                </li>
                <li>Hidden test cases are included when you submit, but details are hidden</li>
                <li>
                  Test thoroughly using &quot;{sqlDdl ? 'Run Query' : 'Run Code'}&quot; before
                  submitting your final answer
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
