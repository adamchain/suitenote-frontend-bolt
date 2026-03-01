import { useState, useEffect } from 'react';
import { RightDrawer, DrawerSection, DrawerField } from '../ui/RightDrawer';
import { Button } from '../ui/Button';
import { formatFileSize, formatRelativeTime } from '../../lib/utils';
import {
  Download,
  File,
  FileAudio,
  FileImage,
  FilePdf,
  FileText,
  FileVideo,
  FileXls,
  Trash,
  PencilSimple,
  Eye,
  Copy,
} from '@phosphor-icons/react';
import { toast } from '../../stores/notificationStore';

/**
 * Phase Two: FileDrawer - File preview in drawer
 *
 * Opens file details and preview in a right drawer without navigating away.
 * Supports image, PDF, video, audio preview.
 */

interface FileDrawerProps {
  /** File to display */
  file: {
    _id: string;
    name: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: string;
    updatedAt?: string;
    storagePath?: string;
    visibility?: string;
  } | null;
  /** Whether drawer is open */
  open: boolean;
  /** Callback to close drawer */
  onClose: () => void;
  /** Callback to download file */
  onDownload?: () => void;
  /** Callback to delete file */
  onDelete?: () => void;
  /** Callback to edit file */
  onEdit?: () => void;
  /** Storage base URL */
  storageBaseUrl?: string;
}

// Get file URL from storage path (Firebase Storage format)
function getFileUrl(storagePath?: string, baseUrl?: string): string | null {
  if (!storagePath) return null;
  if (baseUrl) {
    return `${baseUrl}/${storagePath}`;
  }
  const encodedPath = encodeURIComponent(storagePath);
  return `https://firebasestorage.googleapis.com/v0/b/suitenote-5fcb8.firebasestorage.app/o/${encodedPath}?alt=media`;
}

// Determine preview type
function getPreviewType(mimeType: string): 'image' | 'pdf' | 'video' | 'audio' | 'text' | 'none' {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.startsWith('text/') || mimeType === 'application/json') return 'text';
  return 'none';
}

// Get icon for file type
function getFileIcon(mimeType: string) {
  if (mimeType.startsWith('image/')) return FileImage;
  if (mimeType === 'application/pdf') return FilePdf;
  if (mimeType.startsWith('video/')) return FileVideo;
  if (mimeType.startsWith('audio/')) return FileAudio;
  if (mimeType.startsWith('text/') || mimeType.includes('document')) return FileText;
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return FileXls;
  return File;
}

export function FileDrawer({
  file,
  open,
  onClose,
  onDownload,
  onDelete,
  onEdit,
  storageBaseUrl,
}: FileDrawerProps) {
  const [textContent, setTextContent] = useState<string | null>(null);

  const fileUrl = file ? getFileUrl(file.storagePath, storageBaseUrl) : null;
  const previewType = file ? getPreviewType(file.mimeType) : 'none';
  const FileIcon = file ? getFileIcon(file.mimeType) : File;

  // Load text content for text files
  useEffect(() => {
    if (previewType === 'text' && fileUrl) {
      fetch(fileUrl)
        .then((res) => res.text())
        .then(setTextContent)
        .catch(() => setTextContent(null));
    } else {
      setTextContent(null);
    }
  }, [previewType, fileUrl]);

  const copyLink = () => {
    if (fileUrl) {
      navigator.clipboard.writeText(fileUrl);
      toast.success('Link copied');
    }
  };

  return (
    <RightDrawer
      open={open}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={file?.name || 'File'}
      subtitle={file?.fileName}
      width="wide"
      actions={
        file && (
          <>
            {onEdit && (
              <Button variant="ghost" size="sm" onClick={onEdit}>
                <PencilSimple className="h-4 w-4 mr-1" />
                Edit
              </Button>
            )}
            {onDelete && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onDelete}
                className="text-destructive hover:text-destructive"
              >
                <Trash className="h-4 w-4" />
              </Button>
            )}
          </>
        )
      }
    >
      {file && (
        <div className="divide-y divide-border">
          {/* Preview Section */}
          <DrawerSection>
            <div className="bg-muted/50 rounded-[10px] overflow-hidden">
              {previewType === 'image' && fileUrl && (
                <img
                  src={fileUrl}
                  alt={file.name}
                  className="max-w-full max-h-[400px] mx-auto object-contain"
                />
              )}

              {previewType === 'pdf' && fileUrl && (
                <iframe
                  src={`${fileUrl}#toolbar=0`}
                  className="w-full h-[400px]"
                  title={file.name}
                />
              )}

              {previewType === 'video' && fileUrl && (
                <video
                  src={fileUrl}
                  controls
                  className="w-full max-h-[400px]"
                >
                  Your browser does not support video playback.
                </video>
              )}

              {previewType === 'audio' && fileUrl && (
                <div className="p-8 flex flex-col items-center">
                  <FileAudio className="h-16 w-16 text-muted-foreground mb-4" />
                  <audio src={fileUrl} controls className="w-full max-w-md">
                    Your browser does not support audio playback.
                  </audio>
                </div>
              )}

              {previewType === 'text' && textContent && (
                <pre className="p-4 text-sm text-foreground overflow-auto max-h-[400px] font-mono">
                  {textContent}
                </pre>
              )}

              {previewType === 'none' && (
                <div className="p-12 flex flex-col items-center text-center">
                  <FileIcon className="h-16 w-16 text-muted-foreground mb-4" />
                  <p className="text-sm text-muted-foreground">
                    Preview not available for this file type
                  </p>
                </div>
              )}
            </div>
          </DrawerSection>

          {/* Quick Actions */}
          <DrawerSection>
            <div className="flex flex-wrap gap-2">
              {onDownload && (
                <Button size="sm" onClick={onDownload}>
                  <Download className="h-4 w-4 mr-1" />
                  Download
                </Button>
              )}
              {fileUrl && (
                <Button variant="outline" size="sm" onClick={copyLink}>
                  <Copy className="h-4 w-4 mr-1" />
                  Copy Link
                </Button>
              )}
              {fileUrl && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(fileUrl, '_blank')}
                >
                  <Eye className="h-4 w-4 mr-1" />
                  Open in New Tab
                </Button>
              )}
            </div>
          </DrawerSection>

          {/* File Details */}
          <DrawerSection title="Details">
            <div className="space-y-1">
              <DrawerField label="File Name">
                {file.fileName}
              </DrawerField>
              <DrawerField label="Type">
                {file.mimeType}
              </DrawerField>
              <DrawerField label="Size">
                {formatFileSize(file.sizeBytes)}
              </DrawerField>
              {file.visibility && (
                <DrawerField label="Visibility">
                  <span className="capitalize">{file.visibility}</span>
                </DrawerField>
              )}
              <DrawerField label="Created">
                {formatRelativeTime(file.createdAt)}
              </DrawerField>
              {file.updatedAt && (
                <DrawerField label="Updated">
                  {formatRelativeTime(file.updatedAt)}
                </DrawerField>
              )}
            </div>
          </DrawerSection>
        </div>
      )}
    </RightDrawer>
  );
}

export default FileDrawer;
