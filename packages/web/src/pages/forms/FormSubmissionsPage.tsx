import { useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  useFormSchema,
  useFormSubmissions,
  useFormSchemaStats,
  type FormSubmission,
} from '../../services/forms.api';
import { FilterBar } from '../../components/ui/FilterBar';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { RightDrawer, DrawerSection } from '../../components/ui/RightDrawer';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderAction } from '../../components/page-sections';
import { ContentListPanel } from '../../components/ui/ContentListPanel';
import { formatDateTime, cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { Calendar, ChartBar, Download, Globe, Pencil, User, CaretLeft, CaretRight, X } from '@phosphor-icons/react';

const ITEMS_PER_PAGE = 20;

export default function FormSubmissionsPage() {
  const { id } = useParams<{ id: string }>();
  const [search, setSearch] = useState('');
  const [selectedSubmission, setSelectedSubmission] = useState<FormSubmission | null>(null);
  const [page, setPage] = useState(1);

  const { data: form, isLoading: formLoading } = useFormSchema(id || '');
  const { data: stats } = useFormSchemaStats(id || '');
  const { data: submissionsData, isLoading: submissionsLoading } = useFormSubmissions({
    formSchemaId: id,
    limit: 500, // Fetch more for client-side filtering, or implement server-side pagination
  });

  const isLoading = formLoading || submissionsLoading;
  const submissions = submissionsData?.submissions || [];

  const filteredSubmissions = submissions.filter((sub) => {
    if (!search) return true;
    const searchLower = search.toLowerCase();
    return Object.values(sub.data).some((value) =>
      String(value).toLowerCase().includes(searchLower)
    );
  });

  // Pagination
  const totalPages = Math.ceil(filteredSubmissions.length / ITEMS_PER_PAGE);
  const startIndex = (page - 1) * ITEMS_PER_PAGE;
  const paginatedSubmissions = filteredSubmissions.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  // Reset to page 1 when search changes
  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  // Export submissions to CSV
  const handleExportCSV = useCallback(() => {
    if (!form || submissions.length === 0) {
      toast.error('No submissions to export');
      return;
    }

    // Build CSV headers from form fields + metadata
    const metaHeaders = ['Submitted At', 'Status', 'Contact Name', 'Contact Email', 'IP Address', 'Source'];
    const fieldHeaders = form.fields.map((f) => f.label);
    const allHeaders = [...metaHeaders, ...fieldHeaders];

    // Build CSV rows
    const rows = submissions.map((sub) => {
      const metaValues = [
        new Date(sub.createdAt).toISOString(),
        sub.status,
        sub.contact ? `${sub.contact.attributes.firstName || ''} ${sub.contact.attributes.lastName || ''}`.trim() : '',
        sub.contact?.attributes.email || '',
        sub.ipAddress || '',
        sub.utmSource || '',
      ];

      const fieldValues = form.fields.map((field) => {
        const value = sub.data[field.key];
        if (value === undefined || value === null) return '';
        // Skip base64 image data (signatures) - just note that it exists
        if (typeof value === 'string' && value.startsWith('data:image/')) {
          return '[Signature]';
        }
        if (Array.isArray(value)) return value.join('; ');
        return String(value);
      });

      return [...metaValues, ...fieldValues];
    });

    // Escape CSV values
    const escapeCSV = (val: string) => {
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    };

    // Build CSV content
    const csvContent = [
      allHeaders.map(escapeCSV).join(','),
      ...rows.map((row) => row.map(escapeCSV).join(',')),
    ].join('\n');

    // Download file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${form.name.replace(/[^a-zA-Z0-9]/g, '_')}_submissions_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Exported ${submissions.length} submissions`);
  }, [form, submissions]);

  if (isLoading) {
    return <PageLoader />;
  }

  if (!form) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-lg font-semibold text-foreground">Form not found</h2>
          <Link to="/forms" className="text-muted-foreground hover:text-foreground mt-2 inline-block">
            Back to Forms
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ModulePage
      title={form.name}
      backLink={{ to: '/forms', label: 'Forms' }}
      actions={
        <>
          <PageHeaderAction variant="outline" onClick={handleExportCSV} icon={Download}>Export CSV</PageHeaderAction>
          <PageHeaderAction variant="outline" href={`/forms/${id}/edit`} icon={Pencil}>Edit Form</PageHeaderAction>
        </>
      }
      toolbar={
        <FilterBar>
          <FilterBar.Search value={search} onChange={handleSearchChange} placeholder="Search submissions..." />
        </FilterBar>
      }
    >
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-card rounded-xl border border-border p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Submissions</p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  {stats?.totalSubmissions || 0}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                <ChartBar className="h-5 w-5 text-emerald-400" />
              </div>
            </div>
          </div>
          <div className="bg-card rounded-xl border border-border p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Last 7 Days</p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  {stats?.recentCount || 0}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                <Calendar className="h-5 w-5 text-amber-400" />
              </div>
            </div>
          </div>
          <div className="bg-card rounded-xl border border-border p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Submitted</p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  {stats?.byStatus?.submitted || 0}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
                <User className="h-5 w-5 text-purple-400" />
              </div>
            </div>
          </div>
          <div className="bg-card rounded-xl border border-border p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <div className="mt-1">
                  {form.isPublished ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/10 text-green-400">
                      <Globe className="h-3 w-3" />
                      Published
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-zinc-500/10 text-muted-foreground">
                      Draft
                    </span>
                  )}
                </div>
              </div>
              <div className="h-10 w-10 rounded-xl bg-zinc-500/10 flex items-center justify-center">
                <Globe className="h-5 w-5 text-muted-foreground" />
              </div>
            </div>
          </div>
      </div>

      {/* Submissions Table */}
      <ContentListPanel className="overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h3 className="font-semibold text-foreground">Submissions</h3>
            <span className="text-sm text-muted-foreground">
              {filteredSubmissions.length} total
            </span>
          </div>
          {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {startIndex + 1}-{Math.min(startIndex + ITEMS_PER_PAGE, filteredSubmissions.length)} of {filteredSubmissions.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      <CaretLeft className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      <CaretRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
        </div>

        {filteredSubmissions.length === 0 ? (
            <EmptyState
              icon="file"
              title="No submissions yet"
              description="Submissions will appear here when people fill out your form"
              className="py-12"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">
                      Submitted
                    </th>
                    <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">
                      Contact
                    </th>
                    {form.fields.slice(0, 3).map((field) => (
                      <th key={field.key} className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3 max-w-[200px]">
                        {field.label}
                      </th>
                    ))}
                    <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paginatedSubmissions.map((submission) => (
                    <tr
                      key={submission._id}
                      onClick={() => setSelectedSubmission(submission)}
                      className="hover:bg-muted/50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 text-sm text-foreground whitespace-nowrap">
                        {formatDateTime(submission.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {submission.contact ? (
                          <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded-full bg-muted flex items-center justify-center">
                              <User className="h-3 w-3 text-muted-foreground" />
                            </div>
                            <span className="text-foreground">
                              {submission.contact.attributes.firstName} {submission.contact.attributes.lastName}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">Guest</span>
                        )}
                      </td>
                      {form.fields.slice(0, 3).map((field) => {
                        const value = submission.data[field.key];
                        const displayValue = getDisplayValue(value, field.type);
                        return (
                          <td key={field.key} className="px-4 py-3 text-sm text-foreground max-w-[200px] truncate">
                            {displayValue}
                          </td>
                        );
                      })}
                      <td className="px-4 py-3">
                        <span className={cn(
                          'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                          submission.status === 'completed' ? 'bg-green-500/10 text-green-400' :
                          submission.status === 'failed' ? 'bg-red-500/10 text-red-400' :
                          'bg-zinc-500/10 text-muted-foreground'
                        )}>
                          {submission.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Bottom Pagination */}
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-border flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(1)}
                  disabled={page === 1}
                  className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  First
                </button>
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
                <button
                  onClick={() => setPage(totalPages)}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Last
                </button>
              </div>
            </div>
          )}
      </ContentListPanel>

      {/* Submission Detail Drawer */}
      <RightDrawer
        open={!!selectedSubmission}
        onOpenChange={(open) => !open && setSelectedSubmission(null)}
        title="Submission Details"
        subtitle={selectedSubmission ? formatDateTime(selectedSubmission.createdAt) : undefined}
        width="wide"
      >
        {selectedSubmission && (
          <SubmissionDetail
            submission={selectedSubmission}
            formFields={form.fields}
          />
        )}
      </RightDrawer>
    </ModulePage>
  );
}

// Helper to display values in table
function getDisplayValue(value: unknown, fieldType: string): string {
  if (value === undefined || value === null || value === '') return '—';
  if (fieldType === 'signature' || isBase64Image(value)) return '[Signature]';
  if (Array.isArray(value)) return value.join(', ');
  return String(value);
}

// Check if a value is a base64 image data URL (signature)
function isBase64Image(value: unknown): boolean {
  return typeof value === 'string' && value.startsWith('data:image/');
}

interface SubmissionDetailProps {
  submission: FormSubmission;
  formFields: Array<{ key: string; label: string; type: string }>;
}

function SubmissionDetail({ submission, formFields }: SubmissionDetailProps) {
  return (
    <div className="flex flex-col h-full">
      {/* Metadata */}
      <DrawerSection title="Information">
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between items-center">
            <dt className="text-muted-foreground">Status</dt>
            <dd>
              <span className={cn(
                'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                submission.status === 'completed' ? 'bg-green-500/10 text-green-400' :
                submission.status === 'failed' ? 'bg-red-500/10 text-red-400' :
                'bg-zinc-500/10 text-muted-foreground'
              )}>
                {submission.status}
              </span>
            </dd>
          </div>
          {submission.contact && (
            <div className="flex justify-between items-center">
              <dt className="text-muted-foreground">Contact</dt>
              <dd>
                <Link
                  to={`/contacts/${submission.contactId}`}
                  className="text-primary hover:underline"
                >
                  {submission.contact.attributes.firstName} {submission.contact.attributes.lastName}
                </Link>
              </dd>
            </div>
          )}
          {submission.contact?.attributes.email && (
            <div className="flex justify-between items-center">
              <dt className="text-muted-foreground">Email</dt>
              <dd className="text-foreground">{submission.contact.attributes.email}</dd>
            </div>
          )}
          {submission.utmSource && (
            <div className="flex justify-between items-center">
              <dt className="text-muted-foreground">Source</dt>
              <dd className="text-foreground">{submission.utmSource}</dd>
            </div>
          )}
        </dl>
      </DrawerSection>

      {/* Form Data */}
      <DrawerSection title="Responses" className="flex-1 overflow-y-auto">
        <dl className="space-y-4">
          {formFields.map((field) => {
            const value = submission.data[field.key];
            if (value === undefined || value === null) return null;

            // Render signature fields as images
            const isSignature = field.type === 'signature' || isBase64Image(value);

            return (
              <div key={field.key} className="bg-muted/30 rounded-lg p-3">
                <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                  {field.label}
                </dt>
                <dd className="text-sm text-foreground break-words">
                  {isSignature && typeof value === 'string' ? (
                    <div className="bg-muted rounded-lg p-2 inline-block mt-1">
                      <img
                        src={value}
                        alt="Signature"
                        className="max-w-full h-auto max-h-32"
                        style={{ filter: 'invert(1)' }}
                      />
                    </div>
                  ) : Array.isArray(value) ? (
                    <ul className="list-disc list-inside">
                      {value.map((v, i) => <li key={i}>{String(v)}</li>)}
                    </ul>
                  ) : (
                    <span className="whitespace-pre-wrap">{String(value)}</span>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </DrawerSection>

      {/* Technical Details - Collapsed */}
      {(submission.ipAddress || submission.userAgent || submission.referrer) && (
        <DrawerSection title="Technical Details">
          <dl className="space-y-2 text-xs">
            {submission.ipAddress && (
              <div className="flex justify-between">
                <dt className="text-muted-foreground">IP Address</dt>
                <dd className="text-foreground font-mono">{submission.ipAddress}</dd>
              </div>
            )}
            {submission.userAgent && (
              <div>
                <dt className="text-muted-foreground mb-1">Browser</dt>
                <dd className="text-foreground text-xs break-all">{submission.userAgent}</dd>
              </div>
            )}
            {submission.referrer && (
              <div>
                <dt className="text-muted-foreground mb-1">Referrer</dt>
                <dd className="text-foreground text-xs break-all">{submission.referrer}</dd>
              </div>
            )}
          </dl>
        </DrawerSection>
      )}
    </div>
  );
}
