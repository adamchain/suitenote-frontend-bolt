import { useState, useRef, useCallback, useEffect } from 'react';
import { Modal, ModalBody } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useCreatePlainDoc } from '../../services/files.api';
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
  X,
  CaretDown,
} from '@phosphor-icons/react';
import { cn } from '../../lib/utils';

interface NewDocModalProps {
  isOpen: boolean;
  onClose: () => void;
  folderId?: string;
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

export function NewDocModal({ isOpen, onClose, folderId }: NewDocModalProps) {
  const [name, setName] = useState('');
  const [formatDropdownOpen, setFormatDropdownOpen] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const formatDropdownRef = useRef<HTMLDivElement>(null);
  const createMutation = useCreatePlainDoc();

  const execCommand = useCallback((command: string, value?: string) => {
    document.execCommand(command, false, value);
    editorRef.current?.focus();
  }, []);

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

  const handleSubmit = async () => {
    const docName = name.trim() || 'Untitled Document';
    const content = editorRef.current?.innerHTML || '';

    if (!content.trim() || content === '<br>') {
      toast.error('Please add some content to the document');
      return;
    }

    try {
      await createMutation.mutateAsync({
        name: docName,
        content,
        folderId,
      });
      toast.success('Document created');
      handleClose();
    } catch {
      toast.error('Failed to create document');
    }
  };

  const handleClose = () => {
    setName('');
    setFormatDropdownOpen(false);
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
    }
    onClose();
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

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="full" showCloseButton={false} className="!p-0 !m-0 !rounded-none !max-w-none !h-screen">
      <ModalBody className="p-0 h-full flex flex-col" style={{ background: '#f8f9fa' }}>
        {/* Google Docs-style header */}
        <div
          className="flex items-center justify-between px-4 py-2 border-b"
          style={{ backgroundColor: COLORS.toolbar, borderColor: COLORS.toolbarBorder }}
        >
          <div className="flex items-center gap-3">
            {/* Close button */}
            <button
              onClick={handleClose}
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
                onChange={(e) => setName(e.target.value)}
                className="text-lg font-medium bg-transparent border-0 focus:outline-none focus:ring-0 px-0"
                style={{ color: COLORS.text }}
                placeholder="Untitled document"
              />
              <span className="text-xs" style={{ color: COLORS.textSecondary }}>
                New document
              </span>
            </div>
          </div>

          {/* Create button */}
          <Button
            onClick={handleSubmit}
            isLoading={createMutation.isPending}
            className="bg-blue-600 hover:bg-blue-700"
          >
            Create Document
          </Button>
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
              <div
                ref={editorRef}
                contentEditable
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
                        handleSubmit();
                        break;
                    }
                  }
                }}
              />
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
