import '../../styles/components/empty-state.css';

export interface EmptyStateProps {
  title: string;
  subtitle?: string;
}

/**
 * EmptyState — no data / no results. Use across modules for empty lists.
 */
export default function EmptyState({ title, subtitle }: EmptyStateProps) {
  return (
    <div className="sn-empty">
      <h3>{title}</h3>
      {subtitle && <p>{subtitle}</p>}
    </div>
  );
}
