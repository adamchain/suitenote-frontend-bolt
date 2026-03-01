import '../../styles/layout/page.css';

export interface ModulePageProps {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Standard module page layout: title + actions in top bar, body below.
 * Every module should use this instead of custom padding/headers.
 */
export default function ModulePage({ title, actions, children }: ModulePageProps) {
  return (
    <div className="sn-page">
      <div className="sn-page-top">
        <h1 className="sn-title">{title}</h1>
        <div className="sn-actions">{actions}</div>
      </div>
      <div className="sn-page-body">{children}</div>
    </div>
  );
}
