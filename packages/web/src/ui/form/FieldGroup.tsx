import '../../styles/form/field-group.css';

export interface FieldGroupProps {
  label: string;
  children: React.ReactNode;
}

/**
 * FieldGroup — label + field. Makes forms consistent.
 */
export default function FieldGroup({ label, children }: FieldGroupProps) {
  return (
    <div className="sn-field">
      <label className="sn-label">{label}</label>
      {children}
    </div>
  );
}
