import '../../styles/components/card.css';

export interface CardProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Card — replaces styled divs. Use instead of inline background/padding/border-radius.
 */
export default function Card({ children, className = '' }: CardProps) {
  return <div className={`sn-card ${className}`.trim()}>{children}</div>;
}
