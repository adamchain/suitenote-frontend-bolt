import { useState, useCallback } from 'react';

/**
 * useViewMode - Hook for persisting view mode preference in localStorage.
 * Used in list pages to remember user's preferred view (grid, list, board, etc.)
 *
 * @param key - Unique key for this view mode (e.g., 'contacts-view', 'projects-view')
 * @param defaultMode - Default view mode if none is stored
 * @returns [currentMode, setMode] tuple
 *
 * @example
 * const [viewMode, setViewMode] = useViewMode('contacts-view', 'grid');
 * <button onClick={() => setViewMode('list')}>Switch to List</button>
 */
export function useViewMode<T extends string>(
  key: string,
  defaultMode: T
): [T, (mode: T) => void] {
  const storageKey = `view-mode:${key}`;

  const [mode, setModeState] = useState<T>(() => {
    if (typeof window === 'undefined') return defaultMode;
    try {
      const stored = localStorage.getItem(storageKey);
      return (stored as T) || defaultMode;
    } catch {
      return defaultMode;
    }
  });

  const setMode = useCallback(
    (newMode: T) => {
      setModeState(newMode);
      try {
        localStorage.setItem(storageKey, newMode);
      } catch {
        // localStorage not available
      }
    },
    [storageKey]
  );

  return [mode, setMode];
}

/**
 * useLocalStorageState - Generic hook for persisting any state in localStorage.
 * More flexible version of useViewMode for complex state.
 *
 * @param key - Storage key
 * @param defaultValue - Default value if none stored
 * @returns [value, setValue] tuple
 *
 * @example
 * const [filters, setFilters] = useLocalStorageState('contacts-filters', { status: 'all' });
 */
export function useLocalStorageState<T>(
  key: string,
  defaultValue: T
): [T, (value: T | ((prev: T) => T)) => void] {
  const storageKey = `state:${key}`;

  const [state, setStateInternal] = useState<T>(() => {
    if (typeof window === 'undefined') return defaultValue;
    try {
      const stored = localStorage.getItem(storageKey);
      return stored ? JSON.parse(stored) : defaultValue;
    } catch {
      return defaultValue;
    }
  });

  const setState = useCallback(
    (value: T | ((prev: T) => T)) => {
      setStateInternal((prev) => {
        const newValue = typeof value === 'function' ? (value as (prev: T) => T)(prev) : value;
        try {
          localStorage.setItem(storageKey, JSON.stringify(newValue));
        } catch {
          // localStorage not available
        }
        return newValue;
      });
    },
    [storageKey]
  );

  return [state, setState];
}

/**
 * useSidebarCollapsed - Hook for persisting sidebar collapsed state.
 * Used in module sidebars to remember user preference.
 *
 * @param key - Unique key for this sidebar (e.g., 'emails-sidebar')
 * @returns [isCollapsed, toggleCollapsed, setCollapsed]
 *
 * @example
 * const [isCollapsed, toggleCollapsed] = useSidebarCollapsed('emails-sidebar');
 */
export function useSidebarCollapsed(
  key: string
): [boolean, () => void, (collapsed: boolean) => void] {
  const [isCollapsed, setCollapsed] = useLocalStorageState(`sidebar-collapsed:${key}`, false);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => !prev);
  }, [setCollapsed]);

  return [isCollapsed, toggleCollapsed, setCollapsed];
}

/**
 * useTableSort - Hook for persisting table sort preferences.
 *
 * @param key - Unique key for this table
 * @param defaultSort - Default sort configuration
 * @returns [sort, setSort]
 *
 * @example
 * const [sort, setSort] = useTableSort('contacts-table', { field: 'name', direction: 'asc' });
 */
export interface SortConfig {
  field: string;
  direction: 'asc' | 'desc';
}

export function useTableSort(
  key: string,
  defaultSort: SortConfig
): [SortConfig, (sort: SortConfig) => void] {
  return useLocalStorageState(`table-sort:${key}`, defaultSort);
}

/**
 * useExpandedSections - Hook for persisting expanded/collapsed sections.
 * Used for collapsible sections in sidebars or accordions.
 *
 * @param key - Unique key for this component
 * @param defaultExpanded - Array of section IDs that are expanded by default
 * @returns [expandedIds, toggleSection, isExpanded]
 *
 * @example
 * const [expanded, toggleSection, isExpanded] = useExpandedSections('sidebar', ['main', 'recent']);
 * <button onClick={() => toggleSection('drafts')}>Toggle Drafts</button>
 */
export function useExpandedSections(
  key: string,
  defaultExpanded: string[] = []
): [string[], (sectionId: string) => void, (sectionId: string) => boolean] {
  const [expandedIds, setExpandedIds] = useLocalStorageState(
    `expanded-sections:${key}`,
    defaultExpanded
  );

  const toggleSection = useCallback(
    (sectionId: string) => {
      setExpandedIds((prev) =>
        prev.includes(sectionId)
          ? prev.filter((id) => id !== sectionId)
          : [...prev, sectionId]
      );
    },
    [setExpandedIds]
  );

  const isExpanded = useCallback(
    (sectionId: string) => expandedIds.includes(sectionId),
    [expandedIds]
  );

  return [expandedIds, toggleSection, isExpanded];
}
