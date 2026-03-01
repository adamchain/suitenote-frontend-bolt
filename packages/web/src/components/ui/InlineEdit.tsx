import * as React from 'react';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Check, X, Pencil } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

/**
 * Phase Two: InlineEdit - Click-to-edit field component
 *
 * Features:
 * - Click field to edit
 * - Enter saves
 * - Escape cancels
 * - Auto-save where possible
 * - Support for text, textarea, select
 */

type FieldType = 'text' | 'textarea' | 'select' | 'email' | 'phone' | 'number';

interface SelectOption {
  value: string;
  label: string;
}

interface InlineEditProps {
  /** Current value */
  value: string;
  /** Callback when value is saved */
  onSave: (value: string) => void | Promise<void>;
  /** Field type */
  type?: FieldType;
  /** Placeholder when empty */
  placeholder?: string;
  /** Options for select type */
  options?: SelectOption[];
  /** Disable editing */
  disabled?: boolean;
  /** Show edit icon on hover */
  showEditIcon?: boolean;
  /** Auto-save on blur (vs explicit save button) */
  autoSave?: boolean;
  /** Custom className */
  className?: string;
  /** Label for the field */
  label?: string;
  /** Validation function */
  validate?: (value: string) => string | null;
}

export function InlineEdit({
  value,
  onSave,
  type = 'text',
  placeholder = 'Click to edit',
  options = [],
  disabled = false,
  showEditIcon = true,
  autoSave = true,
  className,
  label,
  validate,
}: InlineEditProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(null);

  // Update edit value when prop value changes
  useEffect(() => {
    if (!isEditing) {
      setEditValue(value);
    }
  }, [value, isEditing]);

  // Focus input when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      if (inputRef.current instanceof HTMLInputElement || inputRef.current instanceof HTMLTextAreaElement) {
        inputRef.current.select();
      }
    }
  }, [isEditing]);

  const handleStartEdit = useCallback(() => {
    if (disabled) return;
    setIsEditing(true);
    setEditValue(value);
    setError(null);
  }, [disabled, value]);

  const handleCancel = useCallback(() => {
    setIsEditing(false);
    setEditValue(value);
    setError(null);
  }, [value]);

  const handleSave = useCallback(async () => {
    // Validate if provided
    if (validate) {
      const validationError = validate(editValue);
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    // Don't save if value hasn't changed
    if (editValue === value) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      await onSave(editValue);
      setIsEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setIsSaving(false);
    }
  }, [editValue, value, onSave, validate]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && type !== 'textarea') {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    }
  }, [handleSave, handleCancel, type]);

  const handleBlur = useCallback(() => {
    if (autoSave) {
      handleSave();
    }
  }, [autoSave, handleSave]);

  // Render display mode
  if (!isEditing) {
    return (
      <div
        className={cn(
          'group relative cursor-pointer rounded-[6px] -mx-2 px-2 py-1',
          'hover:bg-accent transition-colors',
          disabled && 'cursor-not-allowed opacity-50',
          className
        )}
        onClick={handleStartEdit}
        role="button"
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleStartEdit();
          }
        }}
      >
        {label && (
          <span className="block text-xs font-medium text-muted-foreground mb-0.5">
            {label}
          </span>
        )}
        <span className={cn('text-sm', !value && 'text-muted-foreground')}>
          {type === 'select' && value
            ? options.find(o => o.value === value)?.label || value
            : value || placeholder}
        </span>
        {showEditIcon && !disabled && (
          <Pencil
            className="absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
          />
        )}
      </div>
    );
  }

  // Render edit mode
  const inputClasses = cn(
    'w-full px-2 py-1.5 text-sm rounded-[6px]',
    'bg-background border border-border text-foreground',
    'focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent',
    'placeholder:text-muted-foreground',
    error && 'border-destructive focus:ring-destructive'
  );

  return (
    <div className={cn('relative', className)}>
      {label && (
        <label className="block text-xs font-medium text-muted-foreground mb-1">
          {label}
        </label>
      )}

      <div className="flex items-center gap-1">
        {type === 'textarea' ? (
          <textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement>}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            disabled={isSaving}
            className={cn(inputClasses, 'min-h-[80px] resize-y')}
            placeholder={placeholder}
          />
        ) : type === 'select' ? (
          <select
            ref={inputRef as React.RefObject<HTMLSelectElement>}
            value={editValue}
            onChange={(e) => {
              setEditValue(e.target.value);
              if (autoSave) {
                // For select, save immediately on change
                onSave(e.target.value);
                setIsEditing(false);
              }
            }}
            onBlur={handleBlur}
            disabled={isSaving}
            className={inputClasses}
          >
            {placeholder && <option value="">{placeholder}</option>}
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            type={type}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            disabled={isSaving}
            className={inputClasses}
            placeholder={placeholder}
          />
        )}

        {/* Action buttons (shown when not auto-saving) */}
        {!autoSave && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="p-1.5 rounded-[6px] bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
              title="Save (Enter)"
            >
              {isSaving ? (
                <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              disabled={isSaving}
              className="p-1.5 rounded-[6px] hover:bg-accent transition-colors disabled:opacity-50"
              title="Cancel (Esc)"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Error message */}
      {error && (
        <p className="text-xs text-destructive mt-1">{error}</p>
      )}
    </div>
  );
}

/**
 * InlineEditRow - For displaying editable field in a row layout
 */
interface InlineEditRowProps extends InlineEditProps {
  /** Label width */
  labelWidth?: string;
}

export function InlineEditRow({
  label,
  labelWidth = 'w-32',
  ...props
}: InlineEditRowProps) {
  return (
    <div className="flex items-start gap-3 py-2">
      {label && (
        <span className={cn('text-sm font-medium text-muted-foreground shrink-0', labelWidth)}>
          {label}
        </span>
      )}
      <div className="flex-1 min-w-0">
        <InlineEdit {...props} label={undefined} />
      </div>
    </div>
  );
}

export default InlineEdit;
