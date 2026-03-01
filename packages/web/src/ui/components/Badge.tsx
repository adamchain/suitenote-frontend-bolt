import '../../styles/components/badge.css';

export type BadgeVariant = 'default' | 'primary' | 'success' | 'danger';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

/**
 * Badge — statuses (Open, Won, Active, Overdue).
 */
export default function Badge({
  children,
  variant = 'default',
  className = '',
}: BadgeProps) {
  const variantClass = variant === 'default' ? '' : ` sn-badge-${variant}`;
  return (
    <span className={`sn-badge${variantClass} ${className}`.trim()}>
      {children}
    </span>
  );
}
