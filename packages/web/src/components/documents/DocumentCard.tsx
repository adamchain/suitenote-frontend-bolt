import { format, parseISO } from 'date-fns';
import { DocumentIcon } from './DocumentIcon';
import { DocumentTypeBadge } from './DocumentTypeBadge';
import { Dropdown } from '../ui/Dropdown';
import { formatFileSize } from '../../lib/utils';
import type { Document as DocumentType } from '@standard/shared';
import { Download, Eye, Trash } from '@phosphor-icons/react';

interface DocumentCardProps {
  document: DocumentType;
  documentTypeName?: string;
  onView?: () => void;
  onDownload?: () => void;
  onDelete?: () => void;
}

export function DocumentCard({
  document,
  documentTypeName,
  onView,
  onDownload,
  onDelete,
}: DocumentCardProps) {
  const createdDate = typeof document.createdAt === 'string'
    ? parseISO(document.createdAt)
    : document.createdAt;

  const dropdownItems = [];

  if (onView) {
    dropdownItems.push({
      label: 'View',
      icon: <Eye className="h-4 w-4" />,
      onClick: onView,
    });
  }

  if (onDownload) {
    dropdownItems.push({
      label: 'Download',
      icon: <Download className="h-4 w-4" />,
      onClick: onDownload,
    });
  }

  if (onDelete) {
    dropdownItems.push({
      label: 'Delete',
      icon: <Trash className="h-4 w-4" />,
      onClick: onDelete,
      variant: 'danger' as const,
    });
  }

  return (
    <div className="bg-white rounded-lg border border-gray-300 p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-3">
        <DocumentIcon mimeType={document.mimeType} />

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-gray-900 truncate">
                {document.name}
              </h3>
              {documentTypeName && (
                <DocumentTypeBadge typeName={documentTypeName} className="mt-1" />
              )}
            </div>
            {dropdownItems.length > 0 && (
              <Dropdown items={dropdownItems} />
            )}
          </div>

          <div className="mt-2 flex items-center gap-4 text-xs text-gray-500">
            <span>{formatFileSize(document.sizeBytes)}</span>
            <span>{format(createdDate, 'MMM d, yyyy')}</span>
          </div>

          {document.description && (
            <p className="mt-2 text-sm text-gray-600 line-clamp-2">{document.description}</p>
          )}
        </div>
      </div>
    </div>
  );
}
