import * as React from 'react';
import { cn } from '@/lib/utils';

export type StatDisplaySize = 'sm' | 'md' | 'lg';
export type StatDisplayLayout = 'vertical' | 'horizontal';

const sizeVariants: Record<StatDisplaySize, { label: string; value: string }> = {
  sm: {
    label: 'text-xs font-semibold',
    value: 'text-lg font-normal',
  },
  md: {
    label: 'text-xs font-semibold',
    value: 'text-xl font-normal',
  },
  lg: {
    label: 'text-sm font-semibold',
    value: 'text-2xl font-bold',
  },
};

export interface StatDisplayProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Stat label/title */
  label: React.ReactNode;
  /** Stat value - main number or text */
  value: React.ReactNode;
  /** Optional change indicator (e.g., "+5%" or "↑") */
  change?: React.ReactNode;
  /** Change color - positive, negative, or neutral */
  changeColor?: 'positive' | 'negative' | 'neutral';
  /** Size variant */
  size?: StatDisplaySize;
  /** Layout direction */
  layout?: StatDisplayLayout;
  /** Optional icon */
  icon?: React.ReactNode;
  /** Text color override */
  textColor?: 'default' | 'primary' | 'secondary' | 'muted';
}

const changeColorClasses = {
  positive: 'text-green-500',
  negative: 'text-red-500',
  neutral: 'text-zinc-500',
};

const textColorClasses = {
  default: 'text-gray-900',
  primary: 'text-primary',
  secondary: 'text-secondary-900',
  muted: 'text-gray-500',
};

/**
 * Stat Display - Reusable component for displaying statistics
 * 
 * Used in: Dashboard, Financials, Reports, Summary cards
 * 
 * @example
 * <StatDisplay
 *   label="Total Revenue"
 *   value="$12,345"
 *   change="+12%"
 *   changeColor="positive"
 *   size="md"
 * />
 */
export const StatDisplay = React.forwardRef<HTMLDivElement, StatDisplayProps>(
  ({
    label,
    value,
    change,
    changeColor = 'neutral',
    size = 'md',
    layout = 'vertical',
    icon,
    textColor = 'default',
    className,
    ...props
  }, ref) => {
    const sizeStyle = sizeVariants[size];
    
    if (layout === 'horizontal') {
      return (
        <div
          ref={ref}
          className={cn(
            'flex items-center justify-between gap-3',
            className
          )}
          {...props}
        >
          <div className="flex-1">
            <p className={cn('text-xs font-semibold uppercase tracking-wider', 'text-zinc-500')}>
              {label}
            </p>
            <p className={cn(sizeStyle.value, textColorClasses[textColor], 'mt-0.5')}>
              {value}
            </p>
          </div>
          {(icon || change) && (
            <div className="flex items-center gap-2">
              {icon}
              {change && (
                <span className={cn('text-sm font-medium', changeColorClasses[changeColor])}>
                  {change}
                </span>
              )}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        ref={ref}
        className={cn('flex flex-col', className)}
        {...props}
      >
        {/* Label */}
        <p className={cn('text-xs font-semibold uppercase tracking-wider', 'text-zinc-500')}>
          {label}
        </p>

        {/* Value and Change */}
        <div className="flex items-baseline gap-2 mt-0.5">
          <p className={cn(sizeStyle.value, textColorClasses[textColor])}>
            {value}
          </p>
          {change && (
            <span className={cn('text-xs font-medium', changeColorClasses[changeColor])}>
              {change}
            </span>
          )}
        </div>

        {/* Icon */}
        {icon && (
          <div className="mt-2">
            {icon}
          </div>
        )}
      </div>
    );
  }
);

StatDisplay.displayName = 'StatDisplay';
