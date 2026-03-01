import * as React from 'react';
import { cn } from '@/lib/utils';

export type IconBoxColor = 'blue' | 'orange' | 'green' | 'cyan' | 'purple' | 'red' | 'pink' | 'teal';

const colorVariants: Record<IconBoxColor, { bg: string; border: string; text: string }> = {
  blue: {
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/20',
    text: 'text-blue-400',
  },
  orange: {
    bg: 'bg-orange-500/10',
    border: 'border-orange-500/20',
    text: 'text-orange-400',
  },
  green: {
    bg: 'bg-green-500/10',
    border: 'border-green-500/20',
    text: 'text-green-400',
  },
  cyan: {
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-500/20',
    text: 'text-cyan-400',
  },
  purple: {
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/20',
    text: 'text-purple-400',
  },
  red: {
    bg: 'bg-red-500/10',
    border: 'border-red-500/20',
    text: 'text-red-400',
  },
  pink: {
    bg: 'bg-pink-500/10',
    border: 'border-pink-500/20',
    text: 'text-pink-400',
  },
  teal: {
    bg: 'bg-teal-500/10',
    border: 'border-teal-500/20',
    text: 'text-teal-400',
  },
};

export type IconBoxSize = 'sm' | 'md' | 'lg';

const sizeVariants: Record<IconBoxSize, { box: string; icon: string }> = {
  sm: {
    box: 'w-8 h-8',
    icon: 'h-4 w-4',
  },
  md: {
    box: 'w-10 h-10',
    icon: 'h-5 w-5',
  },
  lg: {
    box: 'w-12 h-12',
    icon: 'h-6 w-6',
  },
};

export interface IconBoxProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  color?: IconBoxColor;
  size?: IconBoxSize;
  rounded?: 'sm' | 'md' | 'lg' | 'full';
}

/**
 * Icon Box - A reusable container for displaying icons with color variants
 * 
 * Used for: Dashboard quick actions, alert icons, entity type indicators
 * 
 * @example
 * <IconBox color="blue" size="md">
 *   <UserPlus className="h-5 w-5" />
 * </IconBox>
 */
export const IconBox = React.forwardRef<HTMLDivElement, IconBoxProps>(
  ({ 
    children, 
    color = 'blue', 
    size = 'md',
    rounded = 'md',
    className,
    ...props 
  }, ref) => {
    const colorStyle = colorVariants[color];
    const sizeStyle = sizeVariants[size];
    
    const roundedClasses = {
      sm: 'rounded-lg',
      md: 'rounded-xl',
      lg: 'rounded-2xl',
      full: 'rounded-full',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'flex items-center justify-center border flex-shrink-0',
          sizeStyle.box,
          roundedClasses[rounded],
          colorStyle.bg,
          colorStyle.border,
          className
        )}
        {...props}
      >
        {React.cloneElement(children as React.ReactElement, {
          className: cn(sizeStyle.icon, colorStyle.text, (children as React.ReactElement).props.className),
        })}
      </div>
    );
  }
);

IconBox.displayName = 'IconBox';
