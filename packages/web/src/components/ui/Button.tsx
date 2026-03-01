import * as React from 'react';
import { forwardRef } from 'react';
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from '@/lib/utils';
import { LoadingSpinner } from './LoadingSpinner';

// Primary: #0961F5 pill, Secondary: #E8F1FF pill, font 15px weight 800
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[24px] text-[15px] font-extrabold leading-[19px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-[#0961F5] text-white hover:bg-[#084dd4] dark:bg-[#0961F5] dark:text-white dark:hover:bg-[#084dd4]",
        destructive:
          "bg-red-500 text-white hover:bg-red-600 dark:bg-red-600 dark:hover:bg-red-700",
        outline:
          "border border-gray-200 dark:border-border bg-white dark:bg-card text-[#202244] dark:text-muted-foreground hover:border-gray-300 dark:hover:border-foreground/30",
        secondary:
          "bg-[#E8F1FF] text-[#202244] hover:bg-[#d4e5ff] dark:bg-[#E8F1FF] dark:text-[#202244] dark:hover:bg-[#d4e5ff]",
        ghost: "text-[#202244] dark:text-muted-foreground hover:bg-[#E8F1FF]/50 dark:hover:bg-muted hover:text-[#202244] dark:hover:text-foreground",
        link: "text-[#202244] dark:text-foreground underline-offset-4 hover:underline",
        primary:
          "bg-[#0961F5] text-white hover:bg-[#084dd4] dark:bg-[#0961F5] dark:text-white dark:hover:bg-[#084dd4]",
        danger:
          "bg-red-500 text-white hover:bg-red-600 dark:bg-red-600 dark:hover:bg-red-700",
      },
      size: {
        default: "h-12 px-6 py-2",
        sm: "h-8 px-4 py-1.5 text-xs font-semibold rounded-xl",
        md: "h-12 px-6 py-2",
        lg: "h-12 px-8 py-2",
        icon: "h-10 w-10 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({
    className,
    variant,
    size,
    asChild = false,
    isLoading,
    disabled,
    leftIcon,
    rightIcon,
    children,
    ...props
  }, ref) => {
    // If asChild, use Slot for composition
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref as React.Ref<HTMLElement>}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <>
            <LoadingSpinner size="sm" className="mr-2" />
            Loading...
          </>
        ) : (
          <>
            {leftIcon && <span className="mr-2 flex items-center">{leftIcon}</span>}
            {children}
            {rightIcon && <span className="ml-2 flex items-center">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

// Icon Button for actions without text
interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'default' | 'destructive' | 'link';
  size?: 'sm' | 'md' | 'lg' | 'icon' | 'default';
  'aria-label': string;
}

const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, variant = 'ghost', size = 'icon', children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      >
        {children}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';

export { Button, IconButton, buttonVariants };
