import { cn } from '../../lib/utils';

/**
 * Shared toolbar dropdown — use for filter dropdowns in the 2nd toolbar row.
 * Same look everywhere: CRM (stage, source), Workflows (All/Active/Inactive), status/source/type filters, etc.
 * Matches .page-toolbar-row__tools select styling (transparent bg, subtle border on hover/focus).
 */

export interface ToolbarSelectOption {
  value: string;
  label: string;
}

export interface ToolbarSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ToolbarSelectOption[];
  placeholder?: string;
  className?: string;
}

const TOOLBAR_SELECT_CLASS = cn(
  'h-8 text-[0.875rem] font-medium rounded-lg',
  'bg-transparent border border-transparent',
  'text-foreground cursor-pointer',
  'pl-3 pr-6',
  'hover:border-border focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20',
  'transition-[border-color,box-shadow] duration-150'
);

export function ToolbarSelect({
  value,
  onChange,
  options,
  placeholder,
  className,
}: ToolbarSelectProps) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(TOOLBAR_SELECT_CLASS, className)}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
