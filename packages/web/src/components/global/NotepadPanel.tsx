import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { cn } from '../../lib/utils';
import {
  Minus,
  Plus,
  X,
  CloudCheck,
  CloudSlash,
  ArrowsOut,
  ArrowsIn,
  FolderOpen,
  Note,
  CaretLeft,
  List,
  ListNumbers,
  TextB,
  TextItalic,
  TextUnderline,
  Paperclip,
  Trash,
  MagnifyingGlass,
  DotsThree,
  CaretRight,
} from '@phosphor-icons/react';
import {
  useNotepad,
  useSaveNotepad,
  getNotepadViewState,
  setNotepadViewState,
  type NotepadState,
  type NoteFolder,
  type Note as NoteType,
  type NotepadViewState,
} from '../../services/notepad.api';
import { useDebouncedCallback } from 'use-debounce';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';

interface NotepadPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onMinimize: () => void;
}

// Yellow sticky note colors - like YellowNote app
const COLORS = {
  // Yellow paper shades
  paper: '#fff9c4',
  paperLight: '#fffde7',
  paperDark: '#fff176',
  paperLines: '#e6d98a',
  // Header/UI
  header: '#fbc02d',
  headerDark: '#f9a825',
  headerText: '#5d4037',
  // Text
  text: '#3e2723',
  textLight: '#6d4c41',
  textMuted: '#8d6e63',
  // Accents
  accent: '#ff8f00',
  accentLight: '#ffa726',
  // Folder colors
  folderYellow: '#fdd835',
  // Borders
  border: '#e6d98a',
  borderDark: '#c9b458',
};

export function NotepadPanel({ isOpen, onClose, onMinimize }: NotepadPanelProps) {
  const { data: serverState, isLoading } = useNotepad();
  const saveNotepad = useSaveNotepad();

  const [state, setState] = useState<NotepadState>({ folders: [], notes: [] });
  const [viewState, setViewState] = useState<NotepadViewState>(getNotepadViewState);
  const [hasLocalChanges, setHasLocalChanges] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const initializedRef = useRef(false);

  // Initialize state from server
  useEffect(() => {
    if (serverState && !initializedRef.current) {
      setState(serverState);
      initializedRef.current = true;

      const savedView = getNotepadViewState();

      if (savedView.currentFolderId && !serverState.folders.find(f => f.id === savedView.currentFolderId)) {
        savedView.currentFolderId = null;
        savedView.currentView = 'folders';
      }
      if (savedView.currentNoteId && !serverState.notes.find(n => n.id === savedView.currentNoteId)) {
        savedView.currentNoteId = null;
        if (savedView.currentFolderId) {
          savedView.currentView = 'folder';
        } else {
          savedView.currentView = 'folders';
        }
      }

      setViewState(savedView);
    }
  }, [serverState]);

  useEffect(() => {
    if (initializedRef.current) {
      setNotepadViewState(viewState);
    }
  }, [viewState]);

  const debouncedSave = useDebouncedCallback((newState: NotepadState) => {
    saveNotepad.mutate(newState, {
      onSuccess: () => setHasLocalChanges(false),
    });
  }, 1000);

  const updateState = useCallback((updater: (prev: NotepadState) => NotepadState) => {
    setState((prev) => {
      const newState = updater(prev);
      setHasLocalChanges(true);
      debouncedSave(newState);
      return newState;
    });
  }, [debouncedSave]);

  // Folder operations
  const createFolder = useCallback(() => {
    const id = `folder-${Date.now()}`;
    const newFolder: NoteFolder = {
      id,
      name: 'New Folder',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    updateState(prev => ({
      ...prev,
      folders: [...prev.folders, newFolder],
    }));
    setEditingFolderId(id);
    setEditingFolderName('New Folder');
  }, [updateState]);

  const renameFolder = useCallback((folderId: string, newName: string) => {
    if (!newName.trim()) return;
    updateState(prev => ({
      ...prev,
      folders: prev.folders.map(f =>
        f.id === folderId
          ? { ...f, name: newName.trim(), updatedAt: new Date().toISOString() }
          : f
      ),
    }));
    setEditingFolderId(null);
    setEditingFolderName('');
  }, [updateState]);

  const deleteFolder = useCallback((folderId: string) => {
    updateState(prev => ({
      ...prev,
      folders: prev.folders.filter(f => f.id !== folderId),
      notes: prev.notes.filter(n => n.folderId !== folderId),
    }));
    if (viewState.currentFolderId === folderId) {
      setViewState(prev => ({ ...prev, currentView: 'folders', currentFolderId: null, currentNoteId: null }));
    }
  }, [updateState, viewState.currentFolderId]);

  // Note operations
  const createNote = useCallback((folderId: string) => {
    const id = `note-${Date.now()}`;
    const newNote: NoteType = {
      id,
      folderId,
      title: 'New Note',
      content: '',
      plainText: '',
      attachments: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    updateState(prev => ({
      ...prev,
      notes: [newNote, ...prev.notes],
    }));
    setViewState(prev => ({ ...prev, currentView: 'note', currentNoteId: id }));
  }, [updateState]);

  const updateNote = useCallback((noteId: string, updates: Partial<NoteType>) => {
    updateState(prev => ({
      ...prev,
      notes: prev.notes.map(n =>
        n.id === noteId
          ? { ...n, ...updates, updatedAt: new Date().toISOString() }
          : n
      ),
    }));
  }, [updateState]);

  const deleteNote = useCallback((noteId: string) => {
    updateState(prev => ({
      ...prev,
      notes: prev.notes.filter(n => n.id !== noteId),
    }));
    if (viewState.currentNoteId === noteId) {
      setViewState(prev => ({
        ...prev,
        currentView: 'folder',
        currentNoteId: null,
      }));
    }
  }, [updateState, viewState.currentNoteId]);

  // Computed values
  const currentFolder = useMemo(() => {
    return state.folders.find(f => f.id === viewState.currentFolderId) || null;
  }, [state.folders, viewState.currentFolderId]);

  const currentNotes = useMemo(() => {
    if (!viewState.currentFolderId) return [];
    return state.notes
      .filter(n => n.folderId === viewState.currentFolderId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [state.notes, viewState.currentFolderId]);

  const currentNote = useMemo(() => {
    return state.notes.find(n => n.id === viewState.currentNoteId) || null;
  }, [state.notes, viewState.currentNoteId]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const query = searchQuery.toLowerCase();
    return state.notes.filter(n =>
      n.title.toLowerCase().includes(query) ||
      n.plainText.toLowerCase().includes(query)
    );
  }, [state.notes, searchQuery]);

  // Editor commands
  const execCommand = useCallback((command: string, value?: string) => {
    document.execCommand(command, false, value);
    editorRef.current?.focus();
  }, []);

  const handleEditorChange = useCallback(() => {
    if (!editorRef.current || !currentNote) return;
    const content = editorRef.current.innerHTML;
    const plainText = editorRef.current.innerText;
    updateNote(currentNote.id, { content, plainText });
  }, [currentNote, updateNote]);

  // Navigation
  const navigateToFolder = useCallback((folderId: string) => {
    setViewState({
      currentView: 'folder',
      currentFolderId: folderId,
      currentNoteId: null,
      sidebarOpen: true,
    });
    setSearchQuery('');
  }, []);

  const navigateToNote = useCallback((noteId: string) => {
    const note = state.notes.find(n => n.id === noteId);
    if (note) {
      setViewState(prev => ({
        ...prev,
        currentView: 'note',
        currentFolderId: note.folderId,
        currentNoteId: noteId,
      }));
    }
    setSearchQuery('');
  }, [state.notes]);

  const navigateBack = useCallback(() => {
    if (viewState.currentView === 'note') {
      setViewState(prev => ({
        ...prev,
        currentView: 'folder',
        currentNoteId: null,
      }));
    } else if (viewState.currentView === 'folder') {
      setViewState(prev => ({
        ...prev,
        currentView: 'folders',
        currentFolderId: null,
      }));
    }
  }, [viewState.currentView]);

  // Effects
  useEffect(() => {
    if (editingFolderId && folderInputRef.current) {
      folderInputRef.current.focus();
      folderInputRef.current.select();
    }
  }, [editingFolderId]);

  useEffect(() => {
    if (editorRef.current && currentNote) {
      if (editorRef.current.innerHTML !== currentNote.content) {
        editorRef.current.innerHTML = currentNote.content;
      }
    }
  }, [currentNote?.id]);

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  if (!isOpen) return null;

  return (
    <div
      className={cn(
        'fixed z-50 flex flex-col transition-all duration-200 ease-out overflow-hidden',
        isExpanded
          ? 'top-4 left-4 right-4 bottom-4 rounded-lg'
          : 'top-[10vh] right-4 bottom-4 w-full max-w-md rounded-lg',
        isMobile && !isExpanded && 'left-4 max-w-none'
      )}
      style={{
        background: COLORS.paper,
        boxShadow: '0 10px 40px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.1)',
      }}
      role="dialog"
      aria-label="Notes"
    >
      {/* Sticky note header - yellow/orange gradient */}
      <div
        className="flex items-center justify-between px-3 py-2 flex-shrink-0"
        style={{
          background: `linear-gradient(135deg, ${COLORS.header} 0%, ${COLORS.headerDark} 100%)`,
          borderBottom: `2px solid ${COLORS.borderDark}`,
        }}
      >
        <div className="flex items-center gap-2">
          {(viewState.currentView !== 'folders' || searchQuery) && (
            <button
              onClick={navigateBack}
              className="w-7 h-7 flex items-center justify-center rounded-md transition-colors hover:bg-black/10"
              style={{ color: COLORS.headerText }}
            >
              <CaretLeft className="h-4 w-4" weight="bold" />
            </button>
          )}
          <Note className="h-5 w-5" style={{ color: COLORS.headerText }} weight="fill" />
          <span className="text-sm font-bold" style={{ color: COLORS.headerText }}>
            {searchQuery ? 'Search' :
              viewState.currentView === 'folders' ? 'Notes' :
                viewState.currentView === 'folder' ? currentFolder?.name || 'Notes' :
                  'Note'}
          </span>
          {isLoading ? (
            <span className="text-xs" style={{ color: COLORS.textMuted }}>...</span>
          ) : hasLocalChanges || saveNotepad.isPending ? (
            <CloudSlash className="h-3.5 w-3.5" style={{ color: COLORS.textMuted }} title="Saving..." />
          ) : (
            <CloudCheck className="h-3.5 w-3.5" style={{ color: COLORS.textMuted }} title="Saved" />
          )}
        </div>
        <div className="flex items-center gap-1">
          {viewState.currentView === 'folder' && (
            <button
              onClick={() => currentFolder && createNote(currentFolder.id)}
              className="w-7 h-7 flex items-center justify-center rounded-md transition-colors hover:bg-black/10"
              style={{ color: COLORS.headerText }}
              title="New Note"
            >
              <Plus className="h-4 w-4" weight="bold" />
            </button>
          )}
          {viewState.currentView === 'folders' && (
            <button
              onClick={createFolder}
              className="w-7 h-7 flex items-center justify-center rounded-md transition-colors hover:bg-black/10"
              style={{ color: COLORS.headerText }}
              title="New Folder"
            >
              <Plus className="h-4 w-4" weight="bold" />
            </button>
          )}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-7 h-7 flex items-center justify-center rounded-md transition-colors hover:bg-black/10"
            style={{ color: COLORS.headerText }}
            title={isExpanded ? "Collapse" : "Expand"}
          >
            {isExpanded ? <ArrowsIn className="h-4 w-4" /> : <ArrowsOut className="h-4 w-4" />}
          </button>
          <button
            onClick={onMinimize}
            className="w-7 h-7 flex items-center justify-center rounded-md transition-colors hover:bg-black/10"
            style={{ color: COLORS.headerText }}
            title="Minimize"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-md transition-colors hover:bg-black/10"
            style={{ color: COLORS.headerText }}
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main content area - yellow paper background */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Folders view */}
        {viewState.currentView === 'folders' && (
          <div className="flex-1 flex flex-col min-h-0" style={{ background: COLORS.paperLight }}>
            {/* Search */}
            <div className="p-3" style={{ borderBottom: `1px solid ${COLORS.border}` }}>
              <div className="relative">
                <MagnifyingGlass
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4"
                  style={{ color: COLORS.textMuted }}
                />
                <input
                  type="text"
                  placeholder="Search notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 rounded-lg text-sm border focus:outline-none focus:ring-2"
                  style={{
                    background: COLORS.paper,
                    borderColor: COLORS.border,
                    color: COLORS.text,
                  }}
                />
              </div>
            </div>

            {/* Folders/Search list */}
            <div className="flex-1 overflow-y-auto p-2">
              {searchQuery ? (
                searchResults.length > 0 ? (
                  <div className="space-y-1">
                    {searchResults.map(note => (
                      <button
                        key={note.id}
                        onClick={() => navigateToNote(note.id)}
                        className="w-full text-left p-3 rounded-lg transition-colors hover:bg-yellow-200/50"
                        style={{ background: COLORS.paper }}
                      >
                        <div className="text-sm font-medium truncate" style={{ color: COLORS.text }}>{note.title}</div>
                        <div className="text-xs truncate mt-0.5" style={{ color: COLORS.textMuted }}>{note.plainText.slice(0, 60)}</div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-sm py-8" style={{ color: COLORS.textMuted }}>No notes found</div>
                )
              ) : (
                <div className="space-y-1">
                  {state.folders.map(folder => {
                    const noteCount = state.notes.filter(n => n.folderId === folder.id).length;
                    return (
                      <div
                        key={folder.id}
                        className="group flex items-center gap-3 p-3 rounded-lg transition-colors cursor-pointer hover:bg-yellow-200/50"
                        style={{ background: COLORS.paper }}
                        onClick={() => navigateToFolder(folder.id)}
                      >
                        <FolderOpen className="h-6 w-6 flex-shrink-0" style={{ color: COLORS.folderYellow }} weight="fill" />
                        {editingFolderId === folder.id ? (
                          <input
                            ref={folderInputRef}
                            type="text"
                            value={editingFolderName}
                            onChange={(e) => setEditingFolderName(e.target.value)}
                            onBlur={() => renameFolder(folder.id, editingFolderName)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') renameFolder(folder.id, editingFolderName);
                              if (e.key === 'Escape') {
                                setEditingFolderId(null);
                                setEditingFolderName('');
                              }
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="flex-1 px-2 py-1 rounded text-sm border focus:outline-none focus:ring-1"
                            style={{
                              background: COLORS.paperLight,
                              borderColor: COLORS.border,
                              color: COLORS.text,
                            }}
                          />
                        ) : (
                          <>
                            <span className="flex-1 text-sm font-medium truncate" style={{ color: COLORS.text }}>{folder.name}</span>
                            <span className="text-xs" style={{ color: COLORS.textMuted }}>{noteCount}</span>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                <button className="w-6 h-6 flex items-center justify-center rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/10">
                                  <DotsThree className="h-4 w-4" weight="bold" style={{ color: COLORS.textMuted }} />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="bg-white border-gray-200">
                                <DropdownMenuItem
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingFolderId(folder.id);
                                    setEditingFolderName(folder.name);
                                  }}
                                  className="text-gray-700 hover:bg-gray-100 cursor-pointer"
                                >
                                  Rename
                                </DropdownMenuItem>
                                {folder.id !== 'default' && (
                                  <DropdownMenuItem
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deleteFolder(folder.id);
                                    }}
                                    className="text-red-600 hover:bg-red-50 cursor-pointer"
                                  >
                                    Delete
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </>
                        )}
                        <CaretRight className="h-4 w-4" style={{ color: COLORS.textMuted }} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Notes list view */}
        {viewState.currentView === 'folder' && (
          <div className="flex-1 flex flex-col min-h-0" style={{ background: COLORS.paperLight }}>
            {/* Search in folder */}
            <div className="p-3" style={{ borderBottom: `1px solid ${COLORS.border}` }}>
              <div className="relative">
                <MagnifyingGlass
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4"
                  style={{ color: COLORS.textMuted }}
                />
                <input
                  type="text"
                  placeholder={`Search in ${currentFolder?.name || 'folder'}...`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 rounded-lg text-sm border focus:outline-none focus:ring-2"
                  style={{
                    background: COLORS.paper,
                    borderColor: COLORS.border,
                    color: COLORS.text,
                  }}
                />
              </div>
            </div>

            {/* Notes list */}
            <div className="flex-1 overflow-y-auto p-2">
              {currentNotes.length === 0 ? (
                <div className="text-center py-8">
                  <Note className="h-12 w-12 mx-auto mb-3" style={{ color: COLORS.border }} />
                  <p className="text-sm" style={{ color: COLORS.textMuted }}>No notes yet</p>
                  <button
                    onClick={() => currentFolder && createNote(currentFolder.id)}
                    className="mt-3 px-4 py-2 text-sm font-medium rounded-lg transition-colors"
                    style={{
                      background: COLORS.accent,
                      color: 'white',
                    }}
                  >
                    Create Note
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {(searchQuery ? currentNotes.filter(n =>
                    n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    n.plainText.toLowerCase().includes(searchQuery.toLowerCase())
                  ) : currentNotes).map(note => (
                    <div
                      key={note.id}
                      className={cn(
                        "group p-3 rounded-lg cursor-pointer transition-all",
                        viewState.currentNoteId === note.id
                          ? "ring-2 ring-amber-500 shadow-md"
                          : "hover:shadow-md"
                      )}
                      style={{
                        background: COLORS.paper,
                        borderLeft: `4px solid ${COLORS.accent}`,
                      }}
                      onClick={() => navigateToNote(note.id)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold truncate" style={{ color: COLORS.text }}>{note.title}</div>
                          <div className="text-xs truncate mt-1" style={{ color: COLORS.textMuted }}>
                            {note.plainText.slice(0, 60) || 'No content'}
                          </div>
                          <div className="text-[10px] mt-1" style={{ color: COLORS.textLight }}>
                            {new Date(note.updatedAt).toLocaleDateString()}
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <button className="w-6 h-6 flex items-center justify-center rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/10">
                              <DotsThree className="h-4 w-4" weight="bold" style={{ color: COLORS.textMuted }} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-white border-gray-200">
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteNote(note.id);
                              }}
                              className="text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Note editor - lined paper style */}
        {viewState.currentView === 'note' && (
          <div className="flex-1 flex min-h-0">
            {/* Notes sidebar (desktop only) */}
            {!isMobile && !sidebarCollapsed && (
              <div
                className="w-44 flex flex-col overflow-hidden"
                style={{
                  background: COLORS.paperLight,
                  borderRight: `1px solid ${COLORS.border}`,
                }}
              >
                <div className="flex-1 overflow-y-auto p-1">
                  {currentNotes.map(note => (
                    <div
                      key={note.id}
                      className={cn(
                        "p-2 rounded cursor-pointer transition-colors text-xs mb-1",
                        viewState.currentNoteId === note.id
                          ? "shadow-sm"
                          : "hover:bg-yellow-200/50"
                      )}
                      style={{
                        background: viewState.currentNoteId === note.id ? COLORS.paper : 'transparent',
                        borderLeft: viewState.currentNoteId === note.id ? `3px solid ${COLORS.accent}` : '3px solid transparent',
                      }}
                      onClick={() => navigateToNote(note.id)}
                    >
                      <div className="font-medium truncate" style={{ color: COLORS.text }}>{note.title}</div>
                      <div className="truncate mt-0.5" style={{ color: COLORS.textMuted }}>{note.plainText.slice(0, 25)}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Editor area - yellow lined paper */}
            <div
              className="flex-1 flex flex-col min-h-0"
              style={{
                background: COLORS.paper,
                backgroundImage: `repeating-linear-gradient(${COLORS.paper} 0px, ${COLORS.paper} 27px, ${COLORS.paperLines} 28px)`,
                backgroundSize: '100% 28px',
              }}
            >
              {/* Formatting toolbar */}
              <div
                className="flex items-center gap-1 px-3 py-2 flex-shrink-0"
                style={{
                  background: COLORS.paperDark,
                  borderBottom: `1px solid ${COLORS.border}`,
                }}
              >
                <button
                  onClick={() => execCommand('bold')}
                  className="w-7 h-7 flex items-center justify-center rounded transition-colors hover:bg-black/10"
                  style={{ color: COLORS.text }}
                  title="Bold"
                >
                  <TextB className="h-4 w-4" weight="bold" />
                </button>
                <button
                  onClick={() => execCommand('italic')}
                  className="w-7 h-7 flex items-center justify-center rounded transition-colors hover:bg-black/10"
                  style={{ color: COLORS.text }}
                  title="Italic"
                >
                  <TextItalic className="h-4 w-4" />
                </button>
                <button
                  onClick={() => execCommand('underline')}
                  className="w-7 h-7 flex items-center justify-center rounded transition-colors hover:bg-black/10"
                  style={{ color: COLORS.text }}
                  title="Underline"
                >
                  <TextUnderline className="h-4 w-4" />
                </button>
                <div className="w-px h-4 mx-1" style={{ background: COLORS.border }} />
                <button
                  onClick={() => execCommand('insertUnorderedList')}
                  className="w-7 h-7 flex items-center justify-center rounded transition-colors hover:bg-black/10"
                  style={{ color: COLORS.text }}
                  title="Bullet List"
                >
                  <List className="h-4 w-4" />
                </button>
                <button
                  onClick={() => execCommand('insertOrderedList')}
                  className="w-7 h-7 flex items-center justify-center rounded transition-colors hover:bg-black/10"
                  style={{ color: COLORS.text }}
                  title="Numbered List"
                >
                  <ListNumbers className="h-4 w-4" />
                </button>
                <div className="w-px h-4 mx-1" style={{ background: COLORS.border }} />
                <label
                  className="w-7 h-7 flex items-center justify-center rounded transition-colors hover:bg-black/10 cursor-pointer"
                  style={{ color: COLORS.text }}
                  title="Attach File"
                >
                  <Paperclip className="h-4 w-4" />
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        console.log('File selected:', file.name);
                      }
                    }}
                  />
                </label>
                <div className="flex-1" />
                {!isMobile && (
                  <button
                    onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                    className="w-7 h-7 flex items-center justify-center rounded transition-colors hover:bg-black/10"
                    style={{ color: COLORS.text }}
                    title={sidebarCollapsed ? "Show notes" : "Hide notes"}
                  >
                    {sidebarCollapsed ? <CaretLeft className="h-4 w-4" /> : <CaretRight className="h-4 w-4" />}
                  </button>
                )}
                {currentNote && (
                  <button
                    onClick={() => deleteNote(currentNote.id)}
                    className="w-7 h-7 flex items-center justify-center rounded transition-colors hover:bg-red-100"
                    style={{ color: '#dc2626' }}
                    title="Delete Note"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Title input */}
              <input
                type="text"
                value={currentNote?.title || ''}
                onChange={(e) => currentNote && updateNote(currentNote.id, { title: e.target.value })}
                placeholder="Note title"
                className="px-4 py-3 bg-transparent border-0 text-lg font-bold focus:outline-none"
                style={{
                  color: COLORS.text,
                  lineHeight: '28px',
                }}
              />

              {/* Rich text editor - lined paper effect */}
              <div
                ref={editorRef}
                contentEditable
                onInput={handleEditorChange}
                className="flex-1 px-4 pb-4 overflow-y-auto focus:outline-none"
                style={{
                  color: COLORS.text,
                  fontSize: '14px',
                  lineHeight: '28px',
                  minHeight: '200px',
                }}
                data-placeholder="Start writing..."
              />

              {/* Attachments */}
              {currentNote?.attachments && currentNote.attachments.length > 0 && (
                <div className="px-4 py-2" style={{ borderTop: `1px solid ${COLORS.border}` }}>
                  <div className="text-xs mb-2" style={{ color: COLORS.textMuted }}>Attachments</div>
                  <div className="flex flex-wrap gap-2">
                    {currentNote.attachments.map(att => (
                      <div
                        key={att.id}
                        className="flex items-center gap-2 px-2 py-1 rounded text-xs"
                        style={{ background: COLORS.paperDark, color: COLORS.text }}
                      >
                        <Paperclip className="h-3 w-3" />
                        <span className="truncate max-w-[100px]">{att.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Placeholder styles */}
      <style>{`
        [data-placeholder]:empty:before {
          content: attr(data-placeholder);
          color: ${COLORS.textMuted};
          pointer-events: none;
        }
      `}</style>
    </div>
  );
}
