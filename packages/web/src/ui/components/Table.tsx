import '../../styles/components/table.css';

export interface TableProps {
  children: React.ReactNode;
}

/**
 * Table — one style for CRM, contacts, leads, invoices.
 */
export default function Table({ children }: TableProps) {
  return <table className="sn-table">{children}</table>;
}
