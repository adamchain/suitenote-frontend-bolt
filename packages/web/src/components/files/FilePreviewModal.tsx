import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { formatFileSize, formatRelativeTime } from '../../lib/utils';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  File,
  FileAudio,
  FileImage,
  FilePdf,
  FileText,
  FileVideo,
  FileXls,
  X,
} from '@phosphor-icons/react';

interface FilePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: {
    _id: string;
    name: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: string;
    storagePath?: string;
  } | null;
  storageBaseUrl?: string;
  onDownload?: () => void;
  // For navigating between files
  onPrevious?: () => void;
  onNext?: () => void;
  hasPrevious?: boolean;
  hasNext?: boolean;
}

// Get file URL from storage path (Firebase Storage format)
function getFileUrl(storagePath?: string, baseUrl?: string): string | null {
  if (!storagePath) return null;
  if (baseUrl) {
    return `${baseUrl}/${storagePath}`;
  }
  // Firebase Storage URL format
  const encodedPath = encodeURIComponent(storagePath);
  return `https://firebasestorage.googleapis.com/v0/b/suitenote-5fcb8.firebasestorage.app/o/${encodedPath}?alt=media`;
}

// Excel/spreadsheet MIME types
const SPREADSHEET_MIME_TYPES = [
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.oasis.opendocument.spreadsheet',
  'text/csv',
];

// Word document MIME types
const DOCUMENT_MIME_TYPES = [
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.oasis.opendocument.text',
];

// PowerPoint MIME types
const PRESENTATION_MIME_TYPES = [
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.oasis.opendocument.presentation',
];

// Determine if file type is previewable
function getPreviewType(mimeType: string): 'image' | 'pdf' | 'video' | 'audio' | 'text' | 'office' | 'none' {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.startsWith('text/') || mimeType === 'application/json') return 'text';
  if (SPREADSHEET_MIME_TYPES.includes(mimeType) ||
      DOCUMENT_MIME_TYPES.includes(mimeType) ||
      PRESENTATION_MIME_TYPES.includes(mimeType)) return 'office';
  return 'none';
}

// Get icon for file type
function getFileIcon(mimeType: string) {
  if (mimeType.startsWith('image/')) return FileImage;
  if (mimeType === 'application/pdf') return FilePdf;
  if (mimeType.startsWith('video/')) return FileVideo;
  if (mimeType.startsWith('audio/')) return FileAudio;
  if (mimeType.startsWith('text/')) return FileText;
  if (SPREADSHEET_MIME_TYPES.includes(mimeType)) return FileXls;
  if (DOCUMENT_MIME_TYPES.includes(mimeType)) return FileText;
  if (PRESENTATION_MIME_TYPES.includes(mimeType)) return FileText;
  return File;
}

export function FilePreviewModal({
  isOpen,
  onClose,
  file,
  storageBaseUrl,
  onDownload,
  onPrevious,
  onNext,
  hasPrevious,
  hasNext,
}: FilePreviewModalProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Reset loading state when file changes
  useEffect(() => {
    if (file) {
      setIsLoading(true);
      setHasError(false);

      // Timeout fallback - hide loading after 3 seconds even if onLoad doesn't fire
      // (can happen with CORS or certain file types)
      const timeout = setTimeout(() => {
        setIsLoading(false);
      }, 3000);

      return () => clearTimeout(timeout);
    }
  }, [file?._id]);

  if (!file) return null;

  const fileUrl = getFileUrl(file.storagePath, storageBaseUrl);
  const previewType = getPreviewType(file.mimeType);
  const FileIcon = getFileIcon(file.mimeType);

  const handleLoad = () => {
    setIsLoading(false);
    setHasError(false);
  };

  const handleError = () => {
    setIsLoading(false);
    setHasError(true);
  };

  const handleDownload = () => {
    if (onDownload) {
      onDownload();
    } else if (fileUrl) {
      window.open(fileUrl, '_blank');
    }
  };

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft' && hasPrevious && onPrevious) {
      onPrevious();
    } else if (e.key === 'ArrowRight' && hasNext && onNext) {
      onNext();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl" showCloseButton={false}>
      <div
        className="flex flex-col h-[85vh] bg-background"
        onKeyDown={handleKeyDown}
        tabIndex={0}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card">
          <div className="flex items-center gap-3 min-w-0">
            <FileIcon className="h-5 w-5 text-muted-foreground flex-shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground truncate">{file.name}</h3>
              <p className="text-xs text-muted-foreground">
                {formatFileSize(file.sizeBytes)} • {formatRelativeTime(file.createdAt)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownload}
              leftIcon={<Download className="h-4 w-4" />}
            >
              Download
            </Button>
            <button
              onClick={onClose}
              className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Preview Content */}
        <div className="flex-1 min-h-0 flex items-center justify-center relative overflow-hidden">
          {/* Navigation Arrows */}
          {hasPrevious && onPrevious && (
            <button
              onClick={onPrevious}
              className="absolute left-4 z-10 p-3 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors"
              title="Previous file (←)"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          {hasNext && onNext && (
            <button
              onClick={onNext}
              className="absolute right-4 z-10 p-3 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors"
              title="Next file (→)"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          )}

          {/* Loading State */}
          {isLoading && previewType !== 'none' && !hasError && (
            <div className="absolute inset-0 flex items-center justify-center bg-background">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-primary" />
            </div>
          )}

          {/* Preview Content by Type */}
          {previewType === 'image' && fileUrl && !hasError && (
            <img
              src={fileUrl}
              alt={file.name}
              className="max-w-full max-h-full object-contain"
              onLoad={handleLoad}
              onError={handleError}
            />
          )}

          {previewType === 'pdf' && fileUrl && !hasError && (
            <iframe
              src={`${fileUrl}#toolbar=0&navpanes=0`}
              className="w-full h-full border-0"
              title={file.name}
              onLoad={handleLoad}
              onError={handleError}
            />
          )}

          {previewType === 'video' && fileUrl && !hasError && (
            <video
              src={fileUrl}
              controls
              className="max-w-full max-h-full"
              onLoadedData={handleLoad}
              onError={handleError}
            >
              Your browser does not support video playback.
            </video>
          )}

          {previewType === 'audio' && fileUrl && !hasError && (
            <div className="flex flex-col items-center gap-6 p-8">
              <div className="w-32 h-32 bg-muted rounded-2xl flex items-center justify-center">
                <FileAudio className="h-16 w-16 text-muted-foreground" />
              </div>
              <audio
                src={fileUrl}
                controls
                className="w-full max-w-md"
                onLoadedData={handleLoad}
                onError={handleError}
              >
                Your browser does not support audio playback.
              </audio>
            </div>
          )}

          {previewType === 'office' && fileUrl && !hasError && (
            <iframe
              src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fileUrl)}`}
              className="w-full h-full border-0"
              title={file.name}
              onLoad={handleLoad}
              onError={handleError}
            />
          )}

          {previewType === 'text' && fileUrl && !hasError && (
            <iframe
              src={fileUrl}
              className="w-full h-full border-0 bg-white rounded-lg"
              title={file.name}
              onLoad={handleLoad}
              onError={handleError}
              style={{
                padding: file.mimeType === 'text/html' ? 0 : 20,
                fontFamily: file.mimeType === 'text/html' ? 'inherit' : 'monospace',
              }}
            />
          )}

          {/* No Preview Available or Error */}
          {(previewType === 'none' || hasError || !fileUrl) && (
            <div className="flex flex-col items-center gap-4 p-8 text-center">
              <div className="w-24 h-24 bg-muted rounded-2xl flex items-center justify-center">
                <FileIcon className="h-12 w-12 text-muted-foreground" />
              </div>
              <div>
                <h4 className="text-lg font-semibold text-foreground mb-1">{file.name}</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  {hasError
                    ? 'Unable to load preview'
                    : 'Preview not available for this file type'}
                </p>
                <Button onClick={handleDownload} leftIcon={<Download className="h-4 w-4" />}>
                  Download to View
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Footer with file info */}
        <div className="px-4 py-2 border-t border-border bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{file.mimeType}</span>
            <span>
              {(hasPrevious || hasNext) && (
                <span className="text-muted-foreground/60">Use ← → keys to navigate</span>
              )}
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
