import { useQuery } from '@tanstack/react-query';
import { get } from './api';

// Query keys
export const searchKeys = {
  all: ['search'] as const,
  query: (q: string) => [...searchKeys.all, q] as const,
};

// Types
export interface SearchResult {
  id: string;
  type: 'contact' | 'task' | 'invoice' | 'document' | 'event' | 'workflow' | 'workflow_template' | 'deal';
  title: string;
  subtitle?: string;
  url: string;
}

interface SearchResponse {
  results: SearchResult[];
}

// Hooks
export function useSearch(query: string, enabled = true) {
  return useQuery({
    queryKey: searchKeys.query(query),
    queryFn: () => get<SearchResponse>(`/search?q=${encodeURIComponent(query)}&limit=15`),
    enabled: enabled && query.length >= 2,
    staleTime: 30000, // 30 seconds
  });
}
