'use client';

type CustomInputProps = {
  value: string;
  onChange: (value: string) => void;
};

/**
 * Renders the free-form stdin editor used when running code with custom input.
 *
 * @param props - Component props.
 * @param props.value - Current custom input text.
 * @param props.onChange - Called with the updated text.
 * @returns The custom input area.
 */
export default function CustomInput({ value, onChange }: CustomInputProps) {
  return (
    <div className="bg-[#1e1e1e] p-4 border-b border-gray-700">
      <label className="block text-xs font-bold text-muted-foreground mb-2 uppercase tracking-wide">
        Input
      </label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-24 bg-[#0d0d0d] text-muted-foreground border border-gray-700 rounded p-3 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 resize-none"
        placeholder="Enter your custom input here..."
      />
    </div>
  );
}
