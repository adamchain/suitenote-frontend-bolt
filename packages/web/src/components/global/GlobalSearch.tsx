import { useState, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { get } from '../../services/api';
import type { Contact, Task, Document, Event } from '@standard/shared';
import { Calendar, CheckSquare, CircleNotch, FileText, MagnifyingGlass, Users, X } from '@phosphor-icons/react';

interface SearchResult {
  id: string;
  type: 'contact' | 'task' | 'document' | 'event';
  title: string;
  subtitle?: string;
  href: string;
}

interface SearchResponse {
  contacts: Contact[];
  tasks: Task[];
  documents: Document[];
  events: Event[];
}

export default function GlobalSearch() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [dropdownRect, setDropdownRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const updateDropdownRect = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setDropdownRect({
      top: rect.bottom + 4,
      left: rect.left,
      width: Math.min(rect.width, 32 * 16), // max-w-lg = 32rem
    });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) {
      setDropdownRect(null);
      return;
    }
    updateDropdownRect();
    const onScrollOrResize = () => updateDropdownRect();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [isOpen, updateDropdownRect]);

  // Debounce the query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Single search query that fetches from multiple endpoints
  const { data: searchData, isLoading } = useQuery({
    queryKey: ['global-search', debouncedQuery],
    queryFn: async () => {
      const [contacts, tasks, documents, events] = await Promise.all([
        get<{ contacts: Contact[] }>('/contacts', { search: debouncedQuery, limit: 5 }),
        get<{ tasks: Task[] }>('/tasks', { search: debouncedQuery, limit: 5 }),
        get<{ documents: Document[] }>('/documents', { search: debouncedQuery, limit: 5 }),
        get<{ events: Event[] }>('/scheduling/events', { search: debouncedQuery, limit: 5 }).catch(() => ({ events: [] })),
      ]);
      return {
        contacts: contacts.contacts || [],
        tasks: tasks.tasks || [],
        documents: documents.documents || [],
        events: events.events || [],
      } as SearchResponse;
    },
    enabled: debouncedQuery.length >= 2,
  });

  // Combine results
  useEffect(() => {
    if (!debouncedQuery.trim() || !searchData) {
      setResults([]);
      return;
    }

    const combined: SearchResult[] = [];

    // Add contacts
    searchData.contacts?.forEach((contact) => {
      combined.push({
        id: contact._id,
        type: 'contact',
        title: `${contact.attributes.firstName} ${contact.attributes.lastName}`,
        subtitle: contact.attributes.email || contact.attributes.company,
        href: `/contacts/${contact._id}`,
      });
    });

    // Add tasks
    searchData.tasks?.forEach((task) => {
      combined.push({
        id: task._id,
        type: 'task',
        title: task.title,
        subtitle: task.status,
        href: `/tasks/${task._id}`,
      });
    });

    // Add documents
    searchData.documents?.forEach((doc) => {
      combined.push({
        id: doc._id,
        type: 'document',
        title: doc.name,
        subtitle: doc.mimeType,
        href: `/documents/${doc._id}`,
      });
    });

    // Add events
    searchData.events?.forEach((event) => {
      combined.push({
        id: event._id,
        type: 'event',
        title: event.title,
        subtitle: event.eventTypeId,
        href: `/calendar`,
      });
    });

    setResults(combined);
    setSelectedIndex(0);
  }, [searchData, debouncedQuery]);

  // Keyboard shortcut to open search (Cmd/Ctrl + K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(true);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Handle navigation within results
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter' && results[selectedIndex]) {
        e.preventDefault();
        navigate(results[selectedIndex].href);
        setIsOpen(false);
        setQuery('');
      }
    },
    [results, selectedIndex, navigate]
  );

  const getIcon = (type: SearchResult['type']) => {
    switch (type) {
      case 'contact':
        return <Users className="h-4 w-4 text-primary-500" />;
      case 'task':
        return <CheckSquare className="h-4 w-4 text-yellow-600" />;
      case 'document':
        return <FileText className="h-4 w-4 text-orange-600" />;
      case 'event':
        return <Calendar className="h-4 w-4 text-pink-600" />;
    }
  };

  const close = () => {
    setIsOpen(false);
    setQuery('');
    setResults([]);
  };

  // Search bar styling - uses CSS custom property for theme-aware background
  const inputBarClass =
    'flex items-center gap-2 px-4 py-2 text-sm rounded-lg w-full transition-all duration-150 border-0';

  return (
    <>
      <div ref={containerRef} className="w-full min-w-0">
        {!isOpen ? (
          <button
            onClick={() => setIsOpen(true)}
            className={inputBarClass}
            style={{ backgroundColor: 'var(--search-bg)' }}
          >
            <MagnifyingGlass className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
            <span className="flex-1 text-left text-muted-foreground">Search in Suitenote</span>
            <kbd className="hidden md:inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-muted-foreground bg-background/50 border border-border rounded">
              <span className="text-xs">⌘</span>K
            </kbd>
          </button>
        ) : (
          <div className={`${inputBarClass} ring-2 ring-primary`} style={{ backgroundColor: 'var(--search-bg)' }}>
            <MagnifyingGlass className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search contacts, tasks, documents..."
              className="flex-1 min-w-0 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
            />
            {isLoading && <CircleNotch className="h-4 w-4 text-muted-foreground animate-spin flex-shrink-0" />}
            <button
              type="button"
              onClick={close}
              className="w-6 h-6 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-accent flex-shrink-0 transition-colors"
              aria-label="Close search"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {isOpen &&
        dropdownRect &&
        createPortal(
          <>
            {/* Invisible overlay to capture outside clicks */}
            <div
              className="fixed inset-0 z-40"
              onClick={close}
              aria-hidden
            />
            {/* Results dropdown connected to bottom of search bar */}
            <div
              className="fixed z-50 transform overflow-hidden rounded-lg bg-popover border border-border shadow-lg"
              style={{
                top: dropdownRect.top,
                left: dropdownRect.left,
                width: Math.max(dropdownRect.width, 400),
                maxWidth: 'min(600px, calc(100vw - 32px))',
                maxHeight: 'calc(100vh - ' + (dropdownRect.top + 16) + 'px)',
              }}
            >
              {/* Results - Google-style clean list */}
              {query.trim() ? (
                <div className="max-h-80 overflow-y-auto">
                  {results.length > 0 ? (
                    <ul className="py-2">
                      {results.map((result, index) => (
                        <li key={`${result.type}-${result.id}`}>
                          <button
                            type="button"
                            onClick={() => {
                              navigate(result.href);
                              close();
                            }}
                            className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-all duration-100 ${
                              index === selectedIndex
                                ? 'bg-primary/10 text-primary'
                                : 'hover:bg-accent'
                            }`}
                          >
                            <div className="w-8 h-8 bg-muted rounded-lg flex items-center justify-center flex-shrink-0">
                              {getIcon(result.type)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">
                                {result.title}
                              </p>
                              {result.subtitle && (
                                <p className="text-xs text-muted-foreground truncate">
                                  {result.subtitle}
                                </p>
                              )}
                            </div>
                            <span className="text-xs text-muted-foreground capitalize flex-shrink-0 px-2 py-0.5 bg-muted rounded-full">
                              {result.type}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : !isLoading ? (
                    <div className="py-8 text-center text-muted-foreground">
                      <MagnifyingGlass className="h-6 w-6 mx-auto mb-2 text-muted-foreground/50" />
                      <p className="text-sm">No results found for &quot;{query}&quot;</p>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="py-8 text-center text-muted-foreground">
                  <MagnifyingGlass className="h-6 w-6 mx-auto mb-2 text-muted-foreground/50" />
                  <p className="text-sm">Type to search contacts, tasks, documents...</p>
                </div>
              )}

              {/* Footer hint - compact */}
              <div className="px-3 py-2 border-t border-border bg-muted/50 rounded-b-lg">
                <p className="text-xs text-muted-foreground flex items-center justify-center gap-3">
                  <span><kbd className="px-1 py-0.5 bg-background border border-border rounded text-muted-foreground text-[10px]">↑↓</kbd> navigate</span>
                  <span><kbd className="px-1 py-0.5 bg-background border border-border rounded text-muted-foreground text-[10px]">↵</kbd> select</span>
                  <span><kbd className="px-1 py-0.5 bg-background border border-border rounded text-muted-foreground text-[10px]">esc</kbd> close</span>
                </p>
              </div>
            </div>
          </>,
          document.body
        )}
    </>
  );
}
