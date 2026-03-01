import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

export interface ToolbarPrimaryActionItem {
  label: string;
  onClick: () => void;
}

/** + button: either menu items or custom dropdown content (e.g. inline form) */
export type ToolbarPrimaryAction =
  | { items: ToolbarPrimaryActionItem[] }
  | { dropdownContent: (onClose: () => void) => ReactNode };

interface PageHeaderState {
  /** Page title (e.g., "Tasks", "Inbox") */
  title: string;
  /** Subtitle (e.g., "5 tasks", "12 messages") */
  subtitle?: string;
  /** Optional + button: menu items or custom dropdown (e.g. create task form) */
  primaryAction?: ToolbarPrimaryAction;
}

interface PageHeaderContextValue {
  header: PageHeaderState | null;
  setHeader: (header: PageHeaderState | null) => void;
}

const PageHeaderContext = createContext<PageHeaderContextValue | null>(null);

export function PageHeaderProvider({ children }: { children: ReactNode }) {
  const [header, setHeaderState] = useState<PageHeaderState | null>(null);

  const setHeader = useCallback((newHeader: PageHeaderState | null) => {
    setHeaderState(newHeader);
  }, []);

  return (
    <PageHeaderContext.Provider value={{ header, setHeader }}>
      {children}
    </PageHeaderContext.Provider>
  );
}

export function usePageHeader() {
  const context = useContext(PageHeaderContext);
  if (!context) {
    throw new Error('usePageHeader must be used within PageHeaderProvider');
  }
  return context;
}

/**
 * Hook to set page header from a component.
 * Call this in your page component to set the toolbar header.
 */
export function useSetPageHeader(header: PageHeaderState | null) {
  const { setHeader } = usePageHeader();

  // Use effect to set/clear header
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useState(() => {
    setHeader(header);
    return () => setHeader(null);
  });
}
