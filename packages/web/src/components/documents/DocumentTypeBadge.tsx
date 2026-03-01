import { cn } from '../../lib/utils';

interface DocumentTypeBadgeProps {
  typeName: string;
  className?: string;
}

export function DocumentTypeBadge({ typeName, className }: DocumentTypeBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-800',
        className
      )}
    >
      {typeName}
    </span>
  );
}
