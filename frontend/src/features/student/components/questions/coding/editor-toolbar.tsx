'use client';

import { Play, Loader2, Send, RotateCcw, Maximize2, Minimize2 } from 'lucide-react';
import type { LanguageOption } from '@/features/student/components/questions/coding/types';

type EditorToolbarProps = {
  language: string;
  availableLanguages: LanguageOption[];
  codeByteSize: number;
  isEditorFullscreen: boolean;
  isRunning: boolean;
  isSubmitting: boolean;
  submitCooldown: number;
  hasBlockedKeyword: boolean;
  hasCode: boolean;
  isSql: boolean;
  onLanguageChange: (language: string) => void;
  onToggleFullscreen: () => void;
  onClear: () => void;
  onRun: () => void;
  onSubmit: () => void;
};

/**
 * Renders the editor toolbar: language picker, byte size, fullscreen toggle, and
 * the clear, run, and submit actions with their disabled states.
 *
 * @param props - Component props.
 * @param props.language - Currently selected language identifier.
 * @param props.availableLanguages - Languages allowed by the exam.
 * @param props.codeByteSize - Size of the current code in bytes.
 * @param props.isEditorFullscreen - Whether the editor fills the viewport.
 * @param props.isRunning - Whether a run is in progress.
 * @param props.isSubmitting - Whether a submission is in progress.
 * @param props.submitCooldown - Remaining submit cooldown in seconds.
 * @param props.hasBlockedKeyword - Whether the code contains a forbidden keyword.
 * @param props.hasCode - Whether the editor contains non-whitespace code.
 * @param props.isSql - Switches labels between code and SQL wording.
 * @param props.onLanguageChange - Called with the chosen language identifier.
 * @param props.onToggleFullscreen - Toggles the editor fullscreen state.
 * @param props.onClear - Resets the editor to starter code.
 * @param props.onRun - Runs the code against sample tests.
 * @param props.onSubmit - Submits the code for grading.
 * @returns The editor header toolbar.
 */
export default function EditorToolbar({
  language,
  availableLanguages,
  codeByteSize,
  isEditorFullscreen,
  isRunning,
  isSubmitting,
  submitCooldown,
  hasBlockedKeyword,
  hasCode,
  isSql,
  onLanguageChange,
  onToggleFullscreen,
  onClear,
  onRun,
  onSubmit,
}: EditorToolbarProps) {
  return (
    <div className="bg-[#1e1e1e] border-b border-gray-700 flex items-center justify-end px-4 py-2.5 flex-shrink-0 gap-2 overflow-x-auto">
      <select
        value={language}
        onChange={(e) => onLanguageChange(e.target.value)}
        className="px-3 py-1.5 bg-[#2d2d2d] text-gray-200 border border-gray-600 rounded text-sm font-medium cursor-pointer hover:bg-[#3d3d3d] hover:border-gray-500 focus:outline-none focus:ring-1 focus:ring-primary/30 focus:border-primary transition-all flex-shrink-0"
      >
        {availableLanguages.map((lang) => (
          <option key={lang.value} value={lang.value} className="bg-[#2d2d2d]">
            {lang.label}
          </option>
        ))}
      </select>

      <div className="px-3 py-1.5 bg-[#2d2d2d] text-muted-foreground border border-gray-600 rounded text-xs font-semibold flex-shrink-0">
        Size: {codeByteSize} bytes
      </div>

      <button
        onClick={onToggleFullscreen}
        type="button"
        className="px-2.5 py-1.5 bg-gray-700 hover:bg-gray-600 text-white border border-gray-500 rounded text-xs font-medium transition-all flex items-center justify-center w-9 h-9 flex-shrink-0 relative z-10 shadow-sm"
        title={isEditorFullscreen ? 'Show question panel' : 'Full screen editor'}
      >
        {isEditorFullscreen ? (
          <Minimize2 className="w-5 h-5 text-white" strokeWidth={2} />
        ) : (
          <Maximize2 className="w-5 h-5 text-white" strokeWidth={2} />
        )}
      </button>

      <div className="w-px h-6 bg-gray-600 flex-shrink-0"></div>

      <button
        onClick={onClear}
        disabled={isRunning || isSubmitting}
        type="button"
        className="px-3 py-1.5 bg-[#2d2d2d] hover:bg-[#3d3d3d] text-gray-200 border border-gray-600 rounded text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 disabled:hover:bg-[#2d2d2d] flex-shrink-0 w-[85px]"
        title={isSql ? 'Clear query and reset' : 'Clear code and reset to starter code'}
      >
        <RotateCcw className="w-4 h-4" />
        <span className="text-xs">Clear</span>
      </button>

      <button
        onClick={onRun}
        disabled={isRunning || isSubmitting || !hasCode || hasBlockedKeyword}
        type="button"
        className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-white border border-primary rounded text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 disabled:hover:bg-primary/90 flex-shrink-0 w-auto whitespace-nowrap min-w-[90px]"
        title={isSql ? 'Run query' : 'Run code'}
      >
        {isRunning ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
          </>
        ) : (
          <>
            <Play className="w-4 h-4" />
          </>
        )}
        <span className="text-xs">{isSql ? 'Run Query' : 'Run Code'}</span>
      </button>

      <button
        onClick={onSubmit}
        disabled={isRunning || isSubmitting || !hasCode || submitCooldown > 0 || hasBlockedKeyword}
        type="button"
        className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-white border border-primary/60 rounded text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 disabled:hover:bg-primary flex-shrink-0 w-[100px]"
        title={
          submitCooldown > 0
            ? `Please wait ${submitCooldown} second${submitCooldown !== 1 ? 's' : ''} before submitting again`
            : isSql
              ? 'Submit your query'
              : 'Submit your code'
        }
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
          </>
        ) : submitCooldown > 0 ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
          </>
        ) : (
          <>
            <Send className="w-4 h-4" />
          </>
        )}
        <span className="text-xs">
          {isSubmitting ? 'Submit' : submitCooldown > 0 ? `Wait ${submitCooldown}s` : 'Submit'}
        </span>
      </button>
    </div>
  );
}
