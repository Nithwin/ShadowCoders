'use client';

import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';

const MonacoEditor = dynamic(() => import('@monaco-editor/react'), { ssr: false });

type MonacoEditorInstance = {
  updateOptions: (options: Record<string, unknown>) => void;
};

type MonacoApi = {
  languages: {
    setLanguageConfiguration: (language: string, config: Record<string, unknown>) => void;
  };
};

type CodeEditorProps = {
  value: string;
  /** Application language identifier, used to choose comment tokens. */
  language: string;
  /** Monaco language identifier derived from the selected language. */
  monacoLanguage: string;
  theme: string;
  onChange: (value: string | undefined) => void;
  /** Adjusts the editor height when the results panel is hidden. */
  showTestResults: boolean;
};

const EDITOR_OPTIONS = {
  fontSize: 14,
  lineNumbers: 'on',
  lineNumbersMinChars: 3,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  wordWrap: 'on',
  automaticLayout: true,
  tabSize: 2,
  insertSpaces: true,
  formatOnPaste: true,
  formatOnType: true,
  suggestOnTriggerCharacters: true,
  quickSuggestions: {
    other: true,
    comments: true,
    strings: true,
  },
  acceptSuggestionOnCommitCharacter: true,
  acceptSuggestionOnEnter: 'on',
  snippetSuggestions: 'top',
  suggestSelection: 'first',
  wordBasedSuggestions: 'allDocuments',
  parameterHints: { enabled: true },
  bracketPairColorization: { enabled: true },
  guides: {
    bracketPairs: true,
    indentation: true,
  },
  renderLineHighlight: 'all',
  cursorBlinking: 'smooth',
  cursorSmoothCaretAnimation: 'on',
  smoothScrolling: true,
  contextmenu: true,
  mouseWheelZoom: true,
  multiCursorModifier: 'ctrlCmd',
  accessibilitySupport: 'auto',
} as const;

/**
 * Wraps the client-only Monaco editor and applies the exam's editing options and
 * language comment configuration on mount.
 *
 * @param props - Component props.
 * @param props.value - Current code text.
 * @param props.language - Application language identifier used for comment tokens.
 * @param props.monacoLanguage - Monaco language identifier used for highlighting.
 * @param props.theme - Monaco theme name.
 * @param props.onChange - Called by Monaco with the updated code.
 * @param props.showTestResults - Whether the results panel is visible, which
 * controls whether the editor shrinks to leave room for it.
 * @returns The editor container with a loading fallback.
 */
export default function CodeEditor({
  value,
  language,
  monacoLanguage,
  theme,
  onChange,
  showTestResults,
}: CodeEditorProps) {
  const handleEditorDidMount = (editor: MonacoEditorInstance, monaco: MonacoApi) => {
    editor.updateOptions({
      fontSize: 14,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      automaticLayout: true,
      tabSize: 2,
      formatOnPaste: true,
      formatOnType: true,
      suggestOnTriggerCharacters: true,
      quickSuggestions: {
        other: true,
        comments: true,
        strings: true,
      },
    });

    monaco.languages.setLanguageConfiguration(monacoLanguage, {
      comments: {
        lineComment: language === 'python' ? '#' : '//',
        blockComment: language === 'python' ? ['"""', '"""'] : ['/*', '*/'],
      },
      brackets: [
        ['{', '}'],
        ['[', ']'],
        ['(', ')'],
      ],
      autoClosingPairs: [
        { open: '{', close: '}' },
        { open: '[', close: ']' },
        { open: '(', close: ')' },
        { open: '"', close: '"' },
        { open: "'", close: "'" },
      ],
    });
  };

  return (
    <div
      className={`relative bg-[#1e1e1e] pr-6 transition-all duration-300 ${showTestResults ? 'flex-1 min-h-0' : 'flex-1'}`}
    >
      <div className="absolute inset-0 pr-6">
        <MonacoEditor
          height="100%"
          language={monacoLanguage}
          theme={theme}
          value={value}
          onChange={onChange}
          onMount={handleEditorDidMount}
          options={EDITOR_OPTIONS}
          loading={
            <div className="flex items-center justify-center h-full bg-[#1e1e1e]">
              <div className="text-center">
                <Loader2 className="w-8 h-8 animate-spin text-blue-400 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Loading code editor...</p>
              </div>
            </div>
          }
        />
      </div>
    </div>
  );
}
