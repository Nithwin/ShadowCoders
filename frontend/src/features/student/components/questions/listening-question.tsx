'use client';

import { useState, useRef, useEffect } from 'react';
import { Headphones, Play, Pause, Volume2, AlertCircle } from 'lucide-react';
import QuestionPrompt from '@/features/student/components/questions/question-prompt';
import QuestionOptions from '@/features/student/components/questions/question-options';
import PanelResizeHandle from '@/features/student/components/questions/panel-resize-handle';

type Option = {
  id: string;
  text: string;
};

type ListeningQuestionProps = {
  questionId: string;
  prompt: string;
  options: Option[];
  points: number;
  audioUrl: string;
  maxListenCount?: number;
  answer?: { chosenOptionIds: string[] };
  onChange: (answer: { chosenOptionIds: string[] }) => void;
};

/**
 * Renders a listening question with a play-limited audio player, prompt, and
 * single-select answer list.
 *
 * @param props - Component props.
 * @param props.audioUrl - Resolved URL of the audio asset.
 * @param props.maxListenCount - Maximum number of plays allowed, when limited.
 * @param props.prompt - Question prompt text.
 * @param props.options - Answer options in display order.
 * @param props.answer - Previously selected options restored on mount.
 * @param props.onChange - Called with the newly selected option.
 * @returns The listening question UI.
 */
export default function ListeningQuestion({
  questionId,
  prompt,
  options,
  points,
  audioUrl,
  maxListenCount,
  answer,
  onChange,
}: ListeningQuestionProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [listenCount, setListenCount] = useState(0);
  const [canListen, setCanListen] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chosenOptionIds = answer?.chosenOptionIds || [];

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    if (audioUrl) {
      audioRef.current = new Audio(audioUrl);
      audioRef.current.addEventListener('ended', () => {
        setIsPlaying(false);
      });
      audioRef.current.addEventListener('error', (e) => {
        console.error('Audio error:', e);
        console.error('Audio URL:', audioUrl);
        console.error('Audio element error:', audioRef.current?.error);
        setError(`Failed to load audio. Please check if the file exists. (URL: ${audioUrl})`);
        setIsPlaying(false);
      });
      audioRef.current.addEventListener('loadstart', () => {
        setError(null);
      });
      audioRef.current.addEventListener('canplay', () => {
        setError(null);
      });
    }

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeEventListener('ended', () => {});
        audioRef.current.removeEventListener('error', () => {});
        audioRef.current = null;
      }
    };
  }, [audioUrl]);

  const handlePlay = () => {
    if (!audioRef.current) return;

    if (maxListenCount && listenCount >= maxListenCount) {
      setCanListen(false);
      return;
    }

    if (isPlaying) {
      // Pause is disabled, but we can stop by reloading
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
    } else {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch((err) => {
        console.error('Error playing audio:', err);
        setError('Failed to play audio. Please try again.');
        setIsPlaying(false);
      });
      setIsPlaying(true);
      setListenCount((prev) => prev + 1);

      if (maxListenCount && listenCount + 1 >= maxListenCount) {
        setCanListen(false);
      }
    }
  };

  const selectOption = (optionId: string) => {
    onChange({ chosenOptionIds: [optionId] });
  };

  const remainingListens = maxListenCount ? maxListenCount - listenCount : null;

  return (
    <div className="flex h-full overflow-hidden bg-gray-50">
      <div className="border-r border-gray-300 flex flex-col overflow-hidden bg-white shadow-lg w-[45%]">
        <div className="px-6 py-5 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Headphones className="w-5 h-5 text-blue-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">Listening Question</h2>
            </div>
            <div className="px-4 py-2 bg-amber-100 text-amber-800 rounded-lg text-sm font-bold border border-amber-300 shadow-sm">
              {points} {points === 1 ? 'point' : 'points'}
            </div>
          </div>
        </div>

        <div className="px-6 py-6 border-b border-gray-200 bg-white">
          <div className="flex flex-col items-center gap-4">
            <div className="w-full max-w-md">
              <div className="bg-gradient-to-br from-blue-50 to-indigo-100 rounded-xl p-6 shadow-lg">
                <div className="flex items-center justify-center mb-4">
                  <button
                    type="button"
                    onClick={handlePlay}
                    disabled={!canListen || !!error}
                    className={`
                      w-20 h-20 rounded-full flex items-center justify-center
                      transition-all duration-200 shadow-lg
                      ${
                        canListen && !error
                          ? isPlaying
                            ? 'bg-red-500 hover:bg-red-600 text-white'
                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                          : 'bg-gray-400 cursor-not-allowed text-white'
                      }
                    `}
                  >
                    {isPlaying ? <Pause className="w-8 h-8" /> : <Play className="w-8 h-8 ml-1" />}
                  </button>
                </div>
                <div className="text-center space-y-2">
                  <p className="text-sm font-semibold text-gray-700">
                    {isPlaying
                      ? 'Playing...'
                      : canListen
                        ? 'Click to Play'
                        : 'No more listens available'}
                  </p>
                  {maxListenCount && (
                    <div className="flex items-center justify-center gap-2 text-xs text-gray-600">
                      <Volume2 className="w-4 h-4" />
                      <span>
                        {remainingListens !== null && remainingListens > 0
                          ? `${remainingListens} listen${remainingListens !== 1 ? 's' : ''} remaining`
                          : 'No listens remaining'}
                      </span>
                    </div>
                  )}
                  {error && (
                    <div className="flex items-center justify-center gap-2 text-red-600 text-xs mt-2">
                      <AlertCircle className="w-4 h-4" />
                      <span>{error}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="w-full max-w-md">
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-yellow-800">
                    <p className="font-semibold mb-1">Important:</p>
                    <ul className="list-disc list-inside space-y-1 text-xs">
                      <li>You cannot pause or seek the audio</li>
                      <li>Audio will play from the beginning each time</li>
                      {maxListenCount && (
                        <li>
                          You have {maxListenCount} listen{maxListenCount !== 1 ? 's' : ''} total
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 custom-scrollbar bg-white">
          <QuestionPrompt prompt={prompt} />
        </div>
      </div>

      <PanelResizeHandle />

      <div className="flex flex-col overflow-hidden bg-white shadow-lg w-[55%]">
        <QuestionOptions
          options={options}
          chosenOptionIds={chosenOptionIds}
          onSelect={selectOption}
        />
      </div>
    </div>
  );
}
