import { cn } from '@/lib/utils';

interface ToggleProps {
  /** Whether the switch is on. */
  checked: boolean;
  /** Called with the next state. */
  onCheckedChange: (checked: boolean) => void;
  /** Accessible label for the switch. */
  label: string;
  /** Disables interaction. */
  disabled?: boolean;
  /** Optional extra classes for the root button. */
  className?: string;
}

/**
 * Accessible on/off switch used for boolean exam settings.
 *
 * @param props - Component props.
 * @returns The toggle switch.
 */
export function Toggle({ checked, onCheckedChange, label, disabled, className }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-muted',
        className,
      )}
    >
      <span
        className={cn(
          'inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform',
          checked ? 'translate-x-[18px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}
