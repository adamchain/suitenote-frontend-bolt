import { cn } from '@/lib/utils';

interface SuitenotLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showText?: boolean;
}

export function SuitenoteLogo({ size = 'md', className, showText = false }: SuitenotLogoProps) {
  const sizeClasses = {
    sm: 'h-6 w-auto',
    md: 'h-8 w-auto',
    lg: 'h-10 w-auto',
    xl: 'h-12 w-auto',
  };

  const textSizeClasses = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg',
    xl: 'text-xl',
  };

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <img
        src="/Suitenote-logo.png"
        alt="Suitenote"
        className={cn(sizeClasses[size], 'object-contain max-w-[120px]')}
      />
      {showText && (
        <span className={cn('font-semibold text-foreground', textSizeClasses[size])}>
          Suitenote
        </span>
      )}
    </div>
  );
}
