import { useState, useRef, useCallback, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { useFile, useUpdatePlainDoc, usePlainDocContent, useCreatePlainDoc } from '../../services/files.api';
import { toast } from '../../stores/notificationStore';
import {
  TextB,
  TextItalic,
  TextUnderline,
  TextStrikethrough,
  ListBullets,
  ListNumbers,
  TextAlignLeft,
  TextAlignCenter,
  TextAlignRight,
  TextAlignJustify,
  LinkSimple,
  TextHOne,
  TextHTwo,
  TextHThree,
  Quotes,
  Image,
  ArrowCounterClockwise,
  ArrowClockwise,
  CloudCheck,
  CloudSlash,
  ArrowLeft,
  CaretDown,
  FilePdf,
} from '@phosphor-icons/react';
import { cn } from '../../lib/utils';
import { useDebouncedCallback } from 'use-debounce';
import { PageSectionHeaderBar } from '../../components/page-sections';

export default function DocEditorPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const isNewDoc = !id || id === 'new';
  const folderId = searchParams.get('folderId') || undefined;

  const { data: file, isLoading: isLoadingFile } = useFile(isNewDoc ? '' : id!);
  const { data: contentData, isLoading: isLoadingContent } = usePlainDocContent(isNewDoc ? '' : id!);
  const updateMutation = useUpdatePlainDoc();
  const createMutation = useCreatePlainDoc();

  const [name, setName] = useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formatDropdownOpen, setFormatDropdownOpen] = useState(false);
  const [docId, setDocId] = useState<string | null>(isNewDoc ? null : id!);
  const editorRef = useRef<HTMLDivElement>(null);
  const formatDropdownRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);

  // Initialize editor when file/content loads (for existing docs)
  useEffect(() => {
    if (!isNewDoc && file && contentData?.content !== undefined && !initializedRef.current) {
      setName(file.name);
      if (editorRef.current) {
        editorRef.current.innerHTML = contentData.content;
      }
      setHasUnsavedChanges(false);
      initializedRef.current = true;
    }
  }, [file, contentData, isNewDoc]);

  // Initialize for new docs
  useEffect(() => {
    if (isNewDoc && !initializedRef.current) {
      setName('');
      setHasUnsavedChanges(false);
      initializedRef.current = true;
    }
  }, [isNewDoc]);

  // Reset initialization flag when id changes
  useEffect(() => {
    initializedRef.current = false;
    setDocId(isNewDoc ? null : id!);
  }, [id, isNewDoc]);

  // Close format dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (formatDropdownRef.current && !formatDropdownRef.current.contains(event.target as Node)) {
        setFormatDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Auto-save with debounce (only for existing docs)
  const debouncedSave = useDebouncedCallback(async () => {
    if (!docId || !hasUnsavedChanges) return;

    setIsSaving(true);
    try {
      await updateMutation.mutateAsync({
        _id: docId,
        name: name.trim() || file?.name || 'Untitled',
        content: editorRef.current?.innerHTML || '',
      });
      setHasUnsavedChanges(false);
    } catch {
      // Silent fail for auto-save
    } finally {
      setIsSaving(false);
    }
  }, 2000);

  const execCommand = useCallback((command: string, value?: string) => {
    document.execCommand(command, false, value);
    editorRef.current?.focus();
    setHasUnsavedChanges(true);
    debouncedSave();
  }, [debouncedSave]);

  const handleContentChange = useCallback(() => {
    setHasUnsavedChanges(true);
    debouncedSave();
  }, [debouncedSave]);

  const handleNameChange = useCallback((newName: string) => {
    setName(newName);
    setHasUnsavedChanges(true);
    debouncedSave();
  }, [debouncedSave]);

  const handleSave = async () => {
    const content = editorRef.current?.innerHTML || '';
    const docName = name.trim() || 'Untitled Document';

    setIsSaving(true);
    try {
      if (docId) {
        // Update existing doc
        await updateMutation.mutateAsync({
          _id: docId,
          name: docName,
          content,
        });
        toast.success('Document saved');
      } else {
        // Create new doc
        const newDoc = await createMutation.mutateAsync({
          name: docName,
          content,
          folderId,
        });
        setDocId(newDoc._id);
        // Update URL to reflect the new doc ID without triggering navigation
        window.history.replaceState(null, '', `/docs/${newDoc._id}`);
        toast.success('Document created');
      }
      setHasUnsavedChanges(false);
    } catch {
      toast.error('Failed to save document');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBack = useCallback(() => {
    if (hasUnsavedChanges) {
      if (window.confirm('You have unsaved changes. Leave anyway?')) {
        navigate('/files');
      }
    } else {
      navigate('/files');
    }
  }, [hasUnsavedChanges, navigate]);

  const handleAddLink = () => {
    const url = prompt('Enter URL:');
    if (url) {
      execCommand('createLink', url);
    }
  };

  const handleAddImage = () => {
    const url = prompt('Enter image URL:');
    if (url) {
      execCommand('insertImage', url);
    }
  };

  const handleExportPdf = () => {
    const content = editorRef.current?.innerHTML || '';
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>${name || 'Document'}</title>
          <style>
            @page {
              margin: 0.75in;
              size: letter;
            }
            body {
              font-family: Arial, sans-serif;
              font-size: 16px;
              line-height: 1.625;
              color: #202124;
              margin: 0;
              padding: 0;
            }
            h1 {
              font-size: 1.875rem;
              font-weight: 700;
              margin-top: 1.5rem;
              margin-bottom: 1rem;
            }
            h2 {
              font-size: 1.5rem;
              font-weight: 600;
              margin-top: 1.25rem;
              margin-bottom: 0.75rem;
            }
            h3 {
              font-size: 1.25rem;
              font-weight: 500;
              margin-top: 1rem;
              margin-bottom: 0.5rem;
            }
            p {
              margin: 0.5rem 0;
            }
            ul {
              list-style-type: disc;
              padding-left: 2rem;
              margin: 0.5rem 0;
            }
            ol {
              list-style-type: decimal;
              padding-left: 2rem;
              margin: 0.5rem 0;
            }
            li {
              margin: 0.25rem 0;
            }
            blockquote {
              border-left: 4px solid #d1d5db;
              padding-left: 1rem;
              font-style: italic;
              color: #4b5563;
              margin: 1rem 0;
            }
            a {
              color: #2563eb;
              text-decoration: underline;
            }
            img {
              max-width: 100%;
              height: auto;
              margin: 1rem 0;
            }
            b, strong { font-weight: 700; }
            i, em { font-style: italic; }
            u { text-decoration: underline; }
            s, strike { text-decoration: line-through; }
          </style>
        </head>
        <body>
          ${content}
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave]);

  if (!isNewDoc && isLoadingFile) {
    return (
      <div className="h-full flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!isNewDoc && !file) {
    return (
      <div className="h-full flex items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">Document not found</p>
          <Button onClick={() => navigate('/files')}>Back to Files</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* Compact Header — shared toolbar bar style */}
      <PageSectionHeaderBar>
        <div className="flex items-center gap-2 min-w-0">
          {/* Back button */}
          <button
            type="button"
            onClick={handleBack}
            className="p-1.5 hover:bg-muted rounded transition-colors shrink-0"
          >
            <ArrowLeft className="h-4 w-4 text-muted-foreground" />
          </button>

          {/* Document name */}
          <input
            type="text"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            className="w-48 sm:w-64 h-8 text-sm font-medium bg-transparent border-transparent hover:border-border focus:border-primary rounded px-2 focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder="Untitled document"
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Save status */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground">
            {!isNewDoc && isLoadingContent ? (
              <span>Loading...</span>
            ) : isSaving ? (
              <>
                <CloudSlash className="h-3.5 w-3.5" />
                <span>Saving...</span>
              </>
            ) : hasUnsavedChanges ? (
              <span className="text-amber-500">Unsaved</span>
            ) : (
              <>
                <CloudCheck className="h-3.5 w-3.5 text-green-600" />
                <span className="text-green-600">Saved</span>
              </>
            )}
          </div>

          {/* Export PDF */}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleExportPdf}
            className="h-7 px-2 hidden sm:flex"
          >
            <FilePdf className="h-3.5 w-3.5 sm:mr-1" />
            <span className="hidden sm:inline">PDF</span>
          </Button>

          {/* Save button */}
          <Button
            size="sm"
            onClick={handleSave}
            isLoading={updateMutation.isPending || createMutation.isPending}
            disabled={!isNewDoc && !hasUnsavedChanges}
            className="h-7 px-2"
          >
            {isNewDoc && !docId ? 'Create' : 'Save'}
          </Button>
        </div>
      </PageSectionHeaderBar>

      {/* Toolbar — same bar style */}
      <PageSectionHeaderBar className="gap-1 overflow-x-auto overflow-y-visible relative z-10">
        {/* Undo/Redo */}
        <ToolbarButton onClick={() => execCommand('undo')} title="Undo">
          <ArrowCounterClockwise className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => execCommand('redo')} title="Redo">
          <ArrowClockwise className="h-4 w-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Format dropdown */}
        <div className="relative" ref={formatDropdownRef}>
          <button
            type="button"
            onClick={() => setFormatDropdownOpen(!formatDropdownOpen)}
            className="flex items-center gap-1 px-2 py-1 rounded hover:bg-muted cursor-pointer text-sm text-muted-foreground hover:text-foreground min-w-[100px]"
          >
            <span>Normal</span>
            <CaretDown className="h-3 w-3 ml-auto" />
          </button>
          {formatDropdownOpen && (
            <div className="absolute top-full left-0 mt-1 bg-card border border-border rounded-lg shadow-lg py-1 min-w-[160px] z-50">
              <button
                type="button"
                onClick={() => {
                  execCommand('formatBlock', 'p');
                  setFormatDropdownOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-sm text-foreground hover:bg-muted"
              >
                Normal text
              </button>
              <button
                type="button"
                onClick={() => {
                  execCommand('formatBlock', 'h1');
                  setFormatDropdownOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-2xl font-bold text-foreground hover:bg-muted"
              >
                Heading 1
              </button>
              <button
                type="button"
                onClick={() => {
                  execCommand('formatBlock', 'h2');
                  setFormatDropdownOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-xl font-semibold text-foreground hover:bg-muted"
              >
                Heading 2
              </button>
              <button
                type="button"
                onClick={() => {
                  execCommand('formatBlock', 'h3');
                  setFormatDropdownOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-lg font-medium text-foreground hover:bg-muted"
              >
                Heading 3
              </button>
              <div className="border-t border-border my-1" />
              <button
                type="button"
                onClick={() => {
                  execCommand('formatBlock', 'blockquote');
                  setFormatDropdownOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-sm text-muted-foreground italic hover:bg-muted border-l-2 border-border ml-2"
                style={{ width: 'calc(100% - 8px)' }}
              >
                Quote
              </button>
            </div>
          )}
        </div>

        <ToolbarDivider />

        {/* Text formatting */}
        <ToolbarButton onClick={() => execCommand('bold')} title="Bold (Ctrl+B)">
          <TextB className="h-4 w-4" weight="bold" />
        </ToolbarButton>
        <ToolbarButton onClick={() => execCommand('italic')} title="Italic (Ctrl+I)">
          <TextItalic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => execCommand('underline')} title="Underline (Ctrl+U)">
          <TextUnderline className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => execCommand('strikethrough')} title="Strikethrough">
          <TextStrikethrough className="h-4 w-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Headings */}
        <ToolbarButton onClick={() => execCommand('formatBlock', 'h1')} title="Heading 1">
          <TextHOne className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => execCommand('formatBlock', 'h2')} title="Heading 2">
          <TextHTwo className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => execCommand('formatBlock', 'h3')} title="Heading 3">
          <TextHThree className="h-4 w-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Lists */}
        <ToolbarButton onClick={() => execCommand('insertUnorderedList')} title="Bulleted list">
          <ListBullets className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => execCommand('insertOrderedList')} title="Numbered list">
          <ListNumbers className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => execCommand('formatBlock', 'blockquote')} title="Quote">
          <Quotes className="h-4 w-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Alignment */}
        <ToolbarButton onClick={() => execCommand('justifyLeft')} title="Align left">
          <TextAlignLeft className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => execCommand('justifyCenter')} title="Align center">
          <TextAlignCenter className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => execCommand('justifyRight')} title="Align right">
          <TextAlignRight className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => execCommand('justifyFull')} title="Justify">
          <TextAlignJustify className="h-4 w-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Insert */}
        <ToolbarButton onClick={handleAddLink} title="Insert link">
          <LinkSimple className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={handleAddImage} title="Insert image">
          <Image className="h-4 w-4" />
        </ToolbarButton>
      </PageSectionHeaderBar>

      {/* Document canvas area - centered paper */}
      <div className="flex-1 overflow-y-auto py-6 px-4 bg-muted/30">
        <div className="mx-auto max-w-3xl">
          {/* Paper */}
          <div className="min-h-[800px] rounded-lg bg-card border border-border shadow-sm p-12 sm:p-16">
            {!isNewDoc && isLoadingContent ? (
              <div className="flex items-center justify-center h-48">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
              </div>
            ) : (
              <div
                ref={editorRef}
                contentEditable
                onInput={handleContentChange}
                className={cn(
                  "min-h-full outline-none text-base leading-relaxed text-foreground",
                  "[&_h1]:text-3xl [&_h1]:font-bold [&_h1]:mt-6 [&_h1]:mb-4",
                  "[&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:mt-5 [&_h2]:mb-3",
                  "[&_h3]:text-xl [&_h3]:font-medium [&_h3]:mt-4 [&_h3]:mb-2",
                  "[&_p]:my-2",
                  "[&_ul]:list-disc [&_ul]:pl-8 [&_ul]:my-2",
                  "[&_ol]:list-decimal [&_ol]:pl-8 [&_ol]:my-2",
                  "[&_li]:my-1",
                  "[&_blockquote]:border-l-4 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-muted-foreground [&_blockquote]:my-4",
                  "[&_a]:text-primary [&_a]:underline",
                  "[&_img]:max-w-full [&_img]:h-auto [&_img]:my-4",
                  "[&:empty]:before:content-['Start_typing...'] [&:empty]:before:text-muted-foreground"
                )}
                style={{ fontFamily: 'Arial, sans-serif' }}
                onKeyDown={(e) => {
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    execCommand('insertHTML', '&emsp;');
                  }
                  // Keyboard shortcuts
                  if (e.ctrlKey || e.metaKey) {
                    switch (e.key.toLowerCase()) {
                      case 'b':
                        e.preventDefault();
                        execCommand('bold');
                        break;
                      case 'i':
                        e.preventDefault();
                        execCommand('italic');
                        break;
                      case 'u':
                        e.preventDefault();
                        execCommand('underline');
                        break;
                    }
                  }
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolbarButton({
  onClick,
  title,
  children,
  active = false,
}: {
  onClick: () => void;
  title: string;
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={cn(
        "p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground",
        active && "bg-primary/10 text-primary"
      )}
    >
      {children}
    </button>
  );
}

function ToolbarDivider() {
  return <div className="w-px h-5 bg-border mx-1" />;
}
