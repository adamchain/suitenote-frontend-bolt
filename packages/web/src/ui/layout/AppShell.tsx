import '../../styles/layout/shell.css';

export interface AppShellProps {
  sidebar: React.ReactNode;
  header: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Application frame: sidebar + main (header + content).
 * No module should set page background after using AppShell.
 */
export default function AppShell({ sidebar, header, children }: AppShellProps) {
  return (
    <div className="sn-shell">
      <aside className="sn-sidebar">{sidebar}</aside>
      <div className="sn-main">
        <header className="sn-header">{header}</header>
        <main className="sn-content">{children}</main>
      </div>
    </div>
  );
}
