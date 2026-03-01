import * as React from 'react';
import { cn } from '@/lib/utils';
import type { IconBoxColor } from './IconBox';
import { IconBox } from './IconBox';

export interface QuickActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Icon element (usually Phosphor icon) */
  icon: React.ReactNode;
  /** Button label */
  label: React.ReactNode;
  /** Icon color (matches IconBox colors) */
  color?: IconBoxColor;
}

/**
 * Quick Action Button - Icon button with label for dashboard/action grids
 * 
 * Used in: Dashboard quick actions, action grids, command buttons
 * 
 * @example
 * <QuickActionButton
 *   icon={<UserPlus className="h-5 w-5" />}
 *   label="Add Contact"
 *   color="blue"
 *   onClick={() => navigate('/contacts/new')}
 * />
 */
export const QuickActionButton = React.forwardRef<HTMLButtonElement, QuickActionButtonProps>(
  ({
    icon,
    label,
    color = 'blue',
    className,
    ...props
  }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'flex flex-col items-center gap-2 p-4 rounded-xl',
          'hover:bg-white/5 transition-all',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
          className
        )}
        {...props}
      >
        <IconBox
          color={color}
          size="md"
          rounded="md"
        >
          {icon}
        </IconBox>
        <span className="text-xs font-medium text-white text-center">
          {label}
        </span>
      </button>
    );
  }
);

QuickActionButton.displayName = 'QuickActionButton';
