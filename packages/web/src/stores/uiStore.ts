import { create } from 'zustand';

interface ModalState {
  isOpen: boolean;
  component: React.ReactNode | null;
  props?: Record<string, unknown>;
}

interface ImportJobState {
  id: string | null;
  status: 'pending' | 'processing' | 'completed' | 'failed' | null;
  progress: number;
  totalRecords: number;
  processedRecords: number;
}

interface UIState {
  // Sidebar
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;

  // Global modal
  modal: ModalState;
  openModal: (component: React.ReactNode, props?: Record<string, unknown>) => void;
  closeModal: () => void;

  // Global search
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;

  // Theme (for future use)
  theme: 'light' | 'dark' | 'system';
  setTheme: (theme: 'light' | 'dark' | 'system') => void;

  // Active import job
  activeImportJob: ImportJobState | null;
  setActiveImportJob: (job: ImportJobState | null) => void;
}

export const useUIStore = create<UIState>((set) => ({
  // Sidebar
  sidebarOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

  // Modal
  modal: {
    isOpen: false,
    component: null,
    props: undefined,
  },
  openModal: (component, props) =>
    set({
      modal: {
        isOpen: true,
        component,
        props,
      },
    }),
  closeModal: () =>
    set({
      modal: {
        isOpen: false,
        component: null,
        props: undefined,
      },
    }),

  // Global search
  searchOpen: false,
  setSearchOpen: (open) => set({ searchOpen: open }),

  // Theme
  theme: 'light',
  setTheme: (theme) => set({ theme }),

  // Active import job
  activeImportJob: null,
  setActiveImportJob: (job) => set({ activeImportJob: job }),
}));
