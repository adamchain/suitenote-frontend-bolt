import '../../styles/components/button.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: ButtonVariant;
}

/**
 * Button — primary, secondary, ghost, danger. Matches login page style.
 */
export default function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`sn-btn sn-btn-${variant} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
