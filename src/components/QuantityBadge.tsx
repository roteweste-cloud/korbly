import { formatQuantityLabel } from '../utils/voiceParser';

interface QuantityBadgeProps {
  quantity: number;
  unit: string;
  size?: 'xs' | 'sm' | 'md';
  variant?: 'primary' | 'checked';
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md', string> = {
  xs: 'px-1.5 py-0.5 text-[10px]',
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-2.5 py-1 text-xs',
};

const VARIANT_CLASSES: Record<'primary' | 'checked', string> = {
  primary:
    'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-700/15 dark:bg-emerald-500 dark:text-white dark:ring-emerald-300/20',
  checked:
    'bg-emerald-700/85 text-white dark:bg-emerald-600/85 dark:text-white',
};

/**
 * Kontrastreiches, immer farbig hervorgehobenes Mengen-Badge (inklusive "1×")
 * ohne blasse hellgraue Darstellung.
 */
export function QuantityBadge({
  quantity,
  unit,
  size = 'sm',
  variant = 'primary',
  className = '',
}: QuantityBadgeProps) {
  const label = formatQuantityLabel(quantity, unit);
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-extrabold leading-none tracking-tight tabular-nums ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`.trim()}
    >
      {label}
    </span>
  );
}
