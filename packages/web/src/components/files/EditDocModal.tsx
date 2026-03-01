import { useState, useRef, useCallback, useEffect } from 'react';
import { Modal, ModalBody } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useUpdatePlainDoc, usePlainDocContent } from '../../services/files.api';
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
  X,
  CaretDown,
  FilePdf,
} from '@phosphor-icons/react';
import { cn } from '../../lib/utils';
import { useDebouncedCallback } from 'use-debounce';
import type { File } from '@standard/shared';

interface EditDocModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: File | null;
}

// Google Docs-like color palette
const COLORS = {
  toolbar: '#f9fbfd',
  toolbarBorder: '#dadce0',
  paper: '#ffffff',
  paperShadow: '0 1px 3px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.24)',
  text: '#202124',
  textSecondary: '#5f6368',
  accent: '#1a73e8',
};

export function EditDocModal({ isOpen, onClose, file }: EditDocModalProps) {
  const [name, setName] = useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formatDropdownOpen, setFormatDropdownOpen] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const formatDropdownRef = useRef<HTMLDivElement>(null);
  const updateMutation = useUpdatePlainDoc();

  // Fetch document content
  const { data: contentData, isLoading: isLoadingContent } = usePlainDocContent(file?._id || '');

  // Initialize editor when file/content loads
  useEffect(() => {
    if (file && contentData?.content !== undefined) {
      setName(file.name);
      if (editorRef.current) {
        editorRef.current.innerHTML = contentData.content;
      }
      setHasUnsavedChanges(false);
    }
  }, [file, contentData]);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setName('');
      setHasUnsavedChanges(false);
      setFormatDropdownOpen(false);
      if (editorRef.current) {
        editorRef.current.innerHTML = '';
      }
    }
  }, [isOpen]);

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

  // Auto-save with debounce
  const debouncedSave = useDebouncedCallback(async () => {
    if (!file || !hasUnsavedChanges) return;

    setIsSaving(true);
    try {
      await updateMutation.mutateAsync({
        _id: file._id,
        name: name.trim() || file.name,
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
    if (!file) return;

    const content = editorRef.current?.innerHTML || '';
    if (!content.trim() || content === '<br>') {
      toast.error('Please add some content to the document');
      return;
    }

    setIsSaving(true);
    try {
      await updateMutation.mutateAsync({
        _id: file._id,
        name: name.trim() || file.name,
        content,
      });
      toast.success('Document saved');
      setHasUnsavedChanges(false);
      onClose();
    } catch {
      toast.error('Failed to save document');
    } finally {
      setIsSaving(false);
    }
  };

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
            /* Match editor heading styles exactly */
            h1 {
              font-size: 1.875rem; /* text-3xl = 30px */
              font-weight: 700;
              margin-top: 1.5rem;
              margin-bottom: 1rem;
            }
            h2 {
              font-size: 1.5rem; /* text-2xl = 24px */
              font-weight: 600;
              margin-top: 1.25rem;
              margin-bottom: 0.75rem;
            }
            h3 {
              font-size: 1.25rem; /* text-xl = 20px */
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
            /* Handle bold, italic, underline */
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

  if (!file) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="full" showCloseButton={false} className="!p-0 !m-0 !rounded-none !max-w-none !h-screen">
      <ModalBody className="p-0 h-full flex flex-col" style={{ background: '#f8f9fa' }}>
        {/* Google Docs-style header */}
        <div
          className="flex items-center justify-between px-4 py-2 border-b"
          style={{ backgroundColor: COLORS.toolbar, borderColor: COLORS.toolbarBorder }}
        >
          <div className="flex items-center gap-3">
            {/* Close button */}
            <button
              onClick={onClose}
              className="p-2 rounded hover:bg-gray-200 transition-colors"
            >
              <X className="h-5 w-5" style={{ color: COLORS.textSecondary }} />
            </button>

            {/* Document icon */}
            <div className="w-10 h-10 bg-blue-100 rounded flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
                <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20M8,12H16V14H8V12M8,16H13V18H8V16" />
              </svg>
            </div>

            {/* Document name */}
            <div className="flex flex-col">
              <input
                type="text"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="text-lg font-medium bg-transparent border-0 focus:outline-none focus:ring-0 px-0"
                style={{ color: COLORS.text }}
                placeholder="Untitled document"
              />
            </div>
          </div>

          {/* Center: Save status */}
          <div className="flex items-center gap-2 text-sm" style={{ color: COLORS.textSecondary }}>
            {isLoadingContent ? (
              <span>Loading...</span>
            ) : isSaving ? (
              <>
                <CloudSlash className="h-4 w-4" />
                <span>Saving...</span>
              </>
            ) : hasUnsavedChanges ? (
              <>
                <CloudSlash className="h-4 w-4" />
                <span>Unsaved changes</span>
              </>
            ) : (
              <>
                <CloudCheck className="h-4 w-4 text-green-600" />
                <span className="text-green-600">Saved</span>
              </>
            )}
          </div>

          {/* Right: Export PDF and Save buttons */}
          <div className="flex items-center gap-2">
            <Button
              onClick={handleExportPdf}
              variant="outline"
              className="border-gray-300 text-gray-700 hover:bg-gray-100"
            >
              <FilePdf className="h-4 w-4 mr-1.5" />
              Export PDF
            </Button>

            <Button
              onClick={handleSave}
              isLoading={updateMutation.isPending}
              disabled={!hasUnsavedChanges}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Save & Close
            </Button>
          </div>
        </div>

        {/* Google Docs-style toolbar */}
        <div
          className="flex items-center gap-1 px-4 py-1.5 border-b overflow-x-auto overflow-y-visible"
          style={{ backgroundColor: COLORS.toolbar, borderColor: COLORS.toolbarBorder, position: 'relative', zIndex: 10 }}
        >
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
              className="flex items-center gap-1 px-2 py-1 rounded hover:bg-gray-200 cursor-pointer text-sm text-gray-700 min-w-[120px]"
            >
              <span>Normal text</span>
              <CaretDown className="h-3 w-3 ml-auto" />
            </button>
            {formatDropdownOpen && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl py-1 min-w-[160px]" style={{ zIndex: 9999 }}>
                <button
                  type="button"
                  onClick={() => {
                    execCommand('formatBlock', 'p');
                    setFormatDropdownOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-sm text-gray-700 hover:bg-gray-100"
                >
                  Normal text
                </button>
                <button
                  type="button"
                  onClick={() => {
                    execCommand('formatBlock', 'h1');
                    setFormatDropdownOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-2xl font-bold text-gray-700 hover:bg-gray-100"
                >
                  Heading 1
                </button>
                <button
                  type="button"
                  onClick={() => {
                    execCommand('formatBlock', 'h2');
                    setFormatDropdownOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-xl font-semibold text-gray-700 hover:bg-gray-100"
                >
                  Heading 2
                </button>
                <button
                  type="button"
                  onClick={() => {
                    execCommand('formatBlock', 'h3');
                    setFormatDropdownOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-lg font-medium text-gray-700 hover:bg-gray-100"
                >
                  Heading 3
                </button>
                <div className="border-t border-gray-200 my-1" />
                <button
                  type="button"
                  onClick={() => {
                    execCommand('formatBlock', 'blockquote');
                    setFormatDropdownOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-sm text-gray-500 italic hover:bg-gray-100 border-l-2 border-gray-300 ml-2"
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
        </div>

        {/* Document canvas area - centered paper */}
        <div className="flex-1 overflow-y-auto py-8 px-4" style={{ background: '#f8f9fa' }}>
          <div className="mx-auto" style={{ maxWidth: '816px' }}>
            {/* Paper */}
            <div
              className="min-h-[1056px] rounded"
              style={{
                backgroundColor: COLORS.paper,
                boxShadow: COLORS.paperShadow,
                padding: '72px 96px',
              }}
            >
              {isLoadingContent ? (
                <div className="flex items-center justify-center h-48">
                  <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent" />
                </div>
              ) : (
                <div
                  ref={editorRef}
                  contentEditable
                  onInput={handleContentChange}
                  className={cn(
                    "min-h-full outline-none text-base leading-relaxed",
                    "[&_h1]:text-3xl [&_h1]:font-bold [&_h1]:mt-6 [&_h1]:mb-4",
                    "[&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:mt-5 [&_h2]:mb-3",
                    "[&_h3]:text-xl [&_h3]:font-medium [&_h3]:mt-4 [&_h3]:mb-2",
                    "[&_p]:my-2",
                    "[&_ul]:list-disc [&_ul]:pl-8 [&_ul]:my-2",
                    "[&_ol]:list-decimal [&_ol]:pl-8 [&_ol]:my-2",
                    "[&_li]:my-1",
                    "[&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_blockquote]:my-4",
                    "[&_a]:text-blue-600 [&_a]:underline",
                    "[&_img]:max-w-full [&_img]:h-auto [&_img]:my-4",
                    "[&:empty]:before:content-['Start_typing...'] [&:empty]:before:text-gray-400"
                  )}
                  style={{ color: COLORS.text, fontFamily: 'Arial, sans-serif' }}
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
                        case 's':
                          e.preventDefault();
                          handleSave();
                          break;
                      }
                    }
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </ModalBody>
    </Modal>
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
        "p-2 rounded hover:bg-gray-200 transition-colors",
        active && "bg-blue-100 text-blue-600"
      )}
      style={{ color: active ? COLORS.accent : COLORS.textSecondary }}
    >
      {children}
    </button>
  );
}

function ToolbarDivider() {
  return <div className="w-px h-5 bg-gray-300 mx-1" />;
}
