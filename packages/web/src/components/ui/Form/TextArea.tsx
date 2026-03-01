import { forwardRef } from 'react';
import { cn } from '../../../lib/utils';

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  ({ className, label, error, hint, id, rows = 3, ...props }, ref) => {
    const textAreaId = id || props.name;

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={textAreaId} className="block text-sm font-semibold text-foreground mb-1">
            {label}
            {props.required && <span className="text-destructive ml-1">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={textAreaId}
          rows={rows}
          className={cn(
            'block w-full px-3 py-2 text-sm text-foreground',
            'bg-background border rounded-md',
            'placeholder:text-muted-foreground',
            'focus:outline-none focus:ring-2 focus:ring-offset-0',
            'resize-y',
            error
              ? 'border-destructive/50 focus:border-destructive focus:ring-destructive/50'
              : 'border-border focus:border-primary focus:ring-primary/50',
            'disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed',
            className
          )}
          aria-invalid={!!error}
          aria-describedby={error ? `${textAreaId}-error` : hint ? `${textAreaId}-hint` : undefined}
          {...props}
        />
        {error && (
          <p id={`${textAreaId}-error`} className="mt-1 text-sm text-destructive">
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={`${textAreaId}-hint`} className="mt-1 text-sm text-muted-foreground">
            {hint}
          </p>
        )}
      </div>
    );
  }
);

TextArea.displayName = 'TextArea';
