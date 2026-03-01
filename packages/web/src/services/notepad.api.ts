import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, put, post, del } from './api';

// Legacy tab interface (for migration)
export interface NotepadTab {
  id: string;
  label: string;
}

// New folder/note structure
export interface NoteFolder {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  folderId: string;
  title: string;
  content: string; // Rich text HTML content
  plainText: string; // Plain text for search
  attachments: NoteAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface NoteAttachment {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
}

// New state structure
export interface NotepadState {
  folders: NoteFolder[];
  notes: Note[];
  // Legacy support
  tabs?: NotepadTab[];
  activeTabId?: string;
  content?: Record<string, string>;
}

// View state stored in localStorage
export interface NotepadViewState {
  currentView: 'folders' | 'folder' | 'note';
  currentFolderId: string | null;
  currentNoteId: string | null;
  sidebarOpen: boolean;
}

const defaultFolder: NoteFolder = {
  id: 'default',
  name: 'Notes',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const defaultState: NotepadState = {
  folders: [defaultFolder],
  notes: [],
};

// Migrate legacy tabs to new folder/note structure
function migrateLegacyState(state: NotepadState): NotepadState {
  if (state.tabs && state.tabs.length > 0 && state.content) {
    // Create default folder if none exists
    const folders = state.folders?.length > 0 ? state.folders : [defaultFolder];

    // Convert tabs to notes
    const existingNoteIds = new Set((state.notes || []).map(n => n.id));
    const migratedNotes: Note[] = state.tabs
      .filter(tab => !existingNoteIds.has(tab.id))
      .map(tab => ({
        id: tab.id,
        folderId: 'default',
        title: tab.label,
        content: state.content![tab.id] || '',
        plainText: state.content![tab.id] || '',
        attachments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));

    return {
      folders,
      notes: [...(state.notes || []), ...migratedNotes],
    };
  }

  // Ensure default folder exists
  if (!state.folders || state.folders.length === 0) {
    return {
      ...state,
      folders: [defaultFolder],
      notes: state.notes || [],
    };
  }

  return state;
}

export function useNotepad() {
  return useQuery({
    queryKey: ['notepad'],
    queryFn: async () => {
      try {
        const response = await get<NotepadState>('/notepad');
        if (!response) return defaultState;
        return migrateLegacyState(response);
      } catch {
        return defaultState;
      }
    },
    staleTime: 30000,
  });
}

export function useSaveNotepad() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: NotepadState) => {
      // Clean up legacy fields before saving
      const cleanData: NotepadState = {
        folders: data.folders,
        notes: data.notes,
      };
      const response = await put<NotepadState>('/notepad', cleanData);
      return response;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['notepad'], data);
    },
  });
}

// Helper to get/set view state from localStorage
const VIEW_STATE_KEY = 'notepad_view_state';

export function getNotepadViewState(): NotepadViewState {
  try {
    const stored = localStorage.getItem(VIEW_STATE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {}
  return {
    currentView: 'folders',
    currentFolderId: null,
    currentNoteId: null,
    sidebarOpen: true,
  };
}

export function setNotepadViewState(state: Partial<NotepadViewState>): void {
  try {
    const current = getNotepadViewState();
    localStorage.setItem(VIEW_STATE_KEY, JSON.stringify({ ...current, ...state }));
  } catch {}
}
