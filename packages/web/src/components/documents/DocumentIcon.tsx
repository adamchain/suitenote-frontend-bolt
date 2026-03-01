import { cn } from '../../lib/utils';
import { File, FileAudio, FileImage, FileVideo, FileXls, FileZip } from '@phosphor-icons/react';

interface DocumentIconProps {
  mimeType: string;
  className?: string;
}

// Google Docs style icon - blue outline document with blue lines
function GoogleDocsIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Document body - outline */}
      <path
        d="M4 4C4 2.89543 4.89543 2 6 2H14L20 8V20C20 21.1046 19.1046 22 18 22H6C4.89543 22 4 21.1046 4 20V4Z"
        stroke="#4285F4"
        strokeWidth="1.5"
        fill="none"
      />
      {/* Folded corner */}
      <path
        d="M14 2V6C14 7.10457 14.8954 8 16 8H20"
        stroke="#4285F4"
        strokeWidth="1.5"
        fill="none"
      />
      {/* Text lines */}
      <rect x="7" y="11" width="10" height="1.5" rx="0.75" fill="#4285F4" />
      <rect x="7" y="14" width="10" height="1.5" rx="0.75" fill="#4285F4" />
      <rect x="7" y="17" width="6" height="1.5" rx="0.75" fill="#4285F4" />
    </svg>
  );
}

// Google Sheets style icon - green outline spreadsheet
function GoogleSheetsIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Document body - outline */}
      <path
        d="M4 4C4 2.89543 4.89543 2 6 2H14L20 8V20C20 21.1046 19.1046 22 18 22H6C4.89543 22 4 21.1046 4 20V4Z"
        stroke="#34A853"
        strokeWidth="1.5"
        fill="none"
      />
      {/* Folded corner */}
      <path
        d="M14 2V6C14 7.10457 14.8954 8 16 8H20"
        stroke="#34A853"
        strokeWidth="1.5"
        fill="none"
      />
      {/* Grid - outline */}
      <rect x="7" y="11" width="10" height="7" rx="1" stroke="#34A853" strokeWidth="1" fill="none" />
      <line x1="11" y1="11" x2="11" y2="18" stroke="#34A853" strokeWidth="1" />
      <line x1="7" y1="14.5" x2="17" y2="14.5" stroke="#34A853" strokeWidth="1" />
    </svg>
  );
}

// PDF style icon - red outline document
function PdfIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Document body - outline */}
      <path
        d="M4 4C4 2.89543 4.89543 2 6 2H14L20 8V20C20 21.1046 19.1046 22 18 22H6C4.89543 22 4 21.1046 4 20V4Z"
        stroke="#EA4335"
        strokeWidth="1.5"
        fill="none"
      />
      {/* Folded corner */}
      <path
        d="M14 2V6C14 7.10457 14.8954 8 16 8H20"
        stroke="#EA4335"
        strokeWidth="1.5"
        fill="none"
      />
      {/* PDF text */}
      <text x="12" y="16" textAnchor="middle" fill="#EA4335" fontSize="5" fontWeight="bold" fontFamily="system-ui">PDF</text>
    </svg>
  );
}

export function DocumentIcon({ mimeType, className }: DocumentIconProps) {
  const iconClassName = cn('h-8 w-8', className);

  const getIcon = () => {
    if (mimeType.startsWith('image/')) {
      return <FileImage className={cn(iconClassName, 'text-purple-500')} />;
    }
    if (mimeType.startsWith('video/')) {
      return <FileVideo className={cn(iconClassName, 'text-pink-500')} />;
    }
    if (mimeType.startsWith('audio/')) {
      return <FileAudio className={cn(iconClassName, 'text-green-500')} />;
    }
    if (mimeType.includes('spreadsheet') || mimeType.includes('excel') || mimeType === 'text/csv') {
      return <GoogleSheetsIcon className={iconClassName} />;
    }
    if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('tar')) {
      return <FileZip className={cn(iconClassName, 'text-amber-500')} />;
    }
    if (mimeType.includes('pdf')) {
      return <PdfIcon className={iconClassName} />;
    }
    if (mimeType.includes('document') || mimeType.includes('word') || mimeType.includes('text/')) {
      return <GoogleDocsIcon className={iconClassName} />;
    }
    return <File className={cn(iconClassName, 'text-gray-500')} />;
  };

  return getIcon();
}
