import { useState } from 'react';
import { usePortalDocuments, usePortalDocumentDownload } from '../../services/portal.api';
import { toast } from '../../stores/notificationStore';
import { Card, CardContent } from '../../components/ui/Card';
import { SearchInput } from '../../components/ui/SearchInput';
import { Badge } from '../../components/ui/Badge';
import { format, parseISO } from 'date-fns';
import { Archive, Download, File, FileImage, FileText, FileXls, Presentation } from '@phosphor-icons/react';

const FILE_ICONS: Record<string, React.ElementType> = {
  pdf: FileText,
  doc: FileText,
  docx: FileText,
  xls: FileXls,
  xlsx: FileXls,
  csv: FileXls,
  ppt: Presentation,
  pptx: Presentation,
  jpg: FileImage,
  jpeg: FileImage,
  png: FileImage,
  gif: FileImage,
  zip: Archive,
  rar: Archive,
};

function getFileIcon(fileType: string) {
  const ext = fileType.toLowerCase().replace('.', '');
  return FILE_ICONS[ext] || File;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export default function PortalDocumentsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');

  const { data, isLoading } = usePortalDocuments({
    search: searchTerm || undefined,
    category: selectedCategory || undefined,
  });
  const downloadMutation = usePortalDocumentDownload();

  const documents = data?.documents || [];

  const handleDownload = async (documentId: string) => {
    try {
      await downloadMutation.mutateAsync(documentId);
    } catch {
      toast.error('Failed to download document');
    }
  };

  // Extract unique categories
  const categories = [...new Set(documents.map((d) => d.category).filter(Boolean))];

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Documents</h1>
        <p className="mt-1 text-muted-foreground">Access your files and documents</p>
      </div>

      {/* Filters */}
      <div className="bg-card rounded-lg shadow-sm border border-border p-4 mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <SearchInput
            placeholder="Search documents..."
            value={searchTerm}
            onChange={setSearchTerm}
            className="w-64"
          />
          {categories.length > 0 && (
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="rounded-md border-border shadow-sm focus:border-ring focus:ring-ring text-sm bg-background"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Documents List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
        </div>
      ) : documents.length > 0 ? (
        <div className="space-y-3">
          {documents.map((doc) => {
            const FileIcon = getFileIcon(doc.fileType);
            return (
              <Card key={doc._id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-primary/10 rounded-lg">
                      <FileIcon className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-foreground truncate">{doc.name}</h3>
                      <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                        <span>{formatFileSize(doc.fileSize)}</span>
                        <span className="text-border">|</span>
                        <span>{format(parseISO(doc.uploadedAt), 'MMM d, yyyy')}</span>
                        {doc.category && (
                          <>
                            <span className="text-border">|</span>
                            <Badge variant="default">{doc.category}</Badge>
                          </>
                        )}
                      </div>
                      {doc.description && (
                        <p className="mt-1 text-sm text-muted-foreground line-clamp-1">
                          {doc.description}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => handleDownload(doc._id)}
                      disabled={downloadMutation.isPending}
                      className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors disabled:opacity-50"
                      title="Download"
                    >
                      <Download className="h-5 w-5" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="py-16 text-center">
            <FileText className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No documents found</h3>
            <p className="text-muted-foreground">
              {searchTerm || selectedCategory
                ? 'Try adjusting your search or filters'
                : "You don't have any documents yet"}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
