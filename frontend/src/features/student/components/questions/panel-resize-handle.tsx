'use client';

type PanelResizeHandleProps = {
  value?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  className?: string;
};

/**
 * Renders the draggable divider used to resize split question panels. When
 * `onChange` is omitted the handle is a visual separator only, matching the
 * fixed-width listening layout.
 *
 * @param props - Component props.
 * @param props.value - Current width percentage of the right-hand panel.
 * @param props.onChange - Called with the new width percentage while dragging.
 * @param props.min - Minimum width percentage accepted by the range input.
 * @param props.max - Maximum width percentage accepted by the range input.
 * @param props.className - Extra classes for responsive visibility.
 * @returns The divider, including its invisible range input when resizable.
 */
export default function PanelResizeHandle({
  value = 50,
  onChange,
  min = 30,
  max = 70,
  className = '',
}: PanelResizeHandleProps) {
  return (
    <div
      className={`w-1 bg-gray-300 hover:bg-blue-500 cursor-col-resize flex-shrink-0 transition-colors relative group ${className}`}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-1 h-12 bg-gray-400 group-hover:bg-blue-500 rounded-full transition-colors" />
      </div>
      {onChange && (
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-col-resize"
          style={{ writingMode: 'vertical-lr' }}
        />
      )}
    </div>
  );
}
