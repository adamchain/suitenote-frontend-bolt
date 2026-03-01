/**
 * Real Records Page — recent records across all modules.
 * Observational only. Click → record detail only when the module has a detail page;
 * otherwise row is non-clickable with tooltip "Detail view coming soon."
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { useContacts } from '../services/contacts.api';
import { useAssets } from '../services/assets.api';
import { useInvoices } from '../services/financial.api';
import { useTasks } from '../services/tasks.api';
import { useLeads } from '../services/sales.api';
import { useEvents } from '../services/scheduling.api';
import { useFiles } from '../services/files.api';
import { useCustomModules } from '../services/settings.api';
import { get } from '../services/api';
import type { CustomRecordListResponse } from '../services/settings.api';
import { formatRelativeTime } from '../lib/utils';
import { getPresetById } from '@standard/shared';
import { Calendar, CheckSquare, CurrencyDollar, FileText, Package, Stack, Target, Users } from '@phosphor-icons/react';
import { ModulePage } from '../components/modules/_shared';
import { PageLoader } from '../components/ui/LoadingSpinner';
import { Card } from '../components/ui/Card';

const RECORDS_LIMIT = 30;
const PER_SOURCE_LIMIT = 6;

/** Tooltip for record rows that have no detail page yet (doctrine: record click = detail only). */
const RECORD_DETAIL_COMING_SOON_TOOLTIP = 'Detail view coming soon.';

export interface UnifiedRecord {
  id: string;
  moduleType: 'contact' | 'asset' | 'invoice' | 'task' | 'lead' | 'event' | 'file' | 'custom';
  moduleName: string;
  moduleLabel: string;
  moduleIcon: React.ReactNode;
  moduleColor: string;
  name: string;
  status?: string;
  updatedAt: string;
  href: string;
  /** If false, row is non-clickable with RECORD_DETAIL_COMING_SOON_TOOLTIP. */
  hasDetailPage: boolean;
}

function RecordsPage() {
  const { data: contactsData } = useContacts({
    limit: PER_SOURCE_LIMIT,
    sortBy: 'updatedAt',
    sortOrder: 'desc',
  });
  const { data: assetsData } = useAssets({
    limit: PER_SOURCE_LIMIT,
    sortBy: 'updatedAt',
    sortOrder: 'desc',
  });
  const { data: invoicesData } = useInvoices({
    limit: PER_SOURCE_LIMIT,
    sortBy: 'updatedAt',
    sortOrder: 'desc',
  });
  const { data: tasksData } = useTasks({
    limit: PER_SOURCE_LIMIT,
    sortBy: 'updatedAt',
    sortOrder: 'desc',
  });
  const { data: leadsData } = useLeads({
    limit: PER_SOURCE_LIMIT,
    sortBy: 'updatedAt',
    sortOrder: 'desc',
  });
  const { data: eventsData } = useEvents({
    limit: PER_SOURCE_LIMIT,
  });
  const { data: filesData } = useFiles({
    limit: PER_SOURCE_LIMIT,
  });
  const { data: customModulesData } = useCustomModules();
  // Include disabled modules so their records still appear in Records (read-only)
  const customModulesForRecords = customModulesData?.modules ?? [];
  const customRecordQueries = useQueries({
    queries: customModulesForRecords.slice(0, 5).map((m) => ({
      queryKey: ['custom', m.name, 'records', { limit: 4 }] as const,
      queryFn: () => get<CustomRecordListResponse>(`/custom/${m.name}`, { limit: 4 }),
      enabled: !!m.name,
    })),
  });

  const toDateString = (d: Date | string | undefined): string =>
    d ? (typeof d === 'string' ? d : new Date(d).toISOString()) : '';

  const records = useMemo((): UnifiedRecord[] => {
    const list: UnifiedRecord[] = [];

    // Contacts
    (contactsData?.contacts ?? []).forEach((c) => {
      const name = c.attributes
        ? [c.attributes.firstName, c.attributes.lastName].filter(Boolean).join(' ') || c.attributes.company || 'Contact'
        : 'Contact';
      list.push({
        id: c._id,
        moduleType: 'contact',
        moduleName: 'contacts',
        moduleLabel: 'Contacts',
        moduleIcon: <Users className="h-4 w-4" />,
        moduleColor: '#0078d4',
        name,
        status: c.status,
        updatedAt: toDateString(c.updatedAt),
        href: `/contacts/${c._id}`,
        hasDetailPage: true,
      });
    });

    // Assets
    (assetsData?.assets ?? []).forEach((a) => {
      list.push({
        id: a._id,
        moduleType: 'asset',
        moduleName: 'assets',
        moduleLabel: 'Assets',
        moduleIcon: <Package className="h-4 w-4" />,
        moduleColor: '#ec4899',
        name: a.name || a.code || 'Asset',
        status: a.status,
        updatedAt: toDateString(a.updatedAt),
        href: '/assets',
        hasDetailPage: false,
      });
    });

    // Invoices
    (invoicesData?.invoices ?? []).forEach((i) => {
      list.push({
        id: i._id,
        moduleType: 'invoice',
        moduleName: 'invoices',
        moduleLabel: 'Invoices',
        moduleIcon: <CurrencyDollar className="h-4 w-4" />,
        moduleColor: '#22c55e',
        name: i.invoiceNumber ?? `Invoice ${i._id.slice(-6)}`,
        status: i.status,
        updatedAt: toDateString(i.updatedAt),
        href: `/invoices/${i._id}`,
        hasDetailPage: true,
      });
    });

    // Tasks
    (tasksData?.tasks ?? []).forEach((t) => {
      list.push({
        id: t._id,
        moduleType: 'task',
        moduleName: 'tasks',
        moduleLabel: 'Tasks',
        moduleIcon: <CheckSquare className="h-4 w-4" />,
        moduleColor: '#f59e0b',
        name: t.title || 'Task',
        status: t.status,
        updatedAt: toDateString(t.updatedAt),
        href: `/tasks/${t._id}`,
        hasDetailPage: true,
      });
    });

    // Leads (CRM)
    (leadsData?.leads ?? []).forEach((l) => {
      const name = l.attributes
        ? [l.attributes.firstName, l.attributes.lastName].filter(Boolean).join(' ') || l.attributes.email || 'Lead'
        : 'Lead';
      list.push({
        id: l._id,
        moduleType: 'lead',
        moduleName: 'crm',
        moduleLabel: 'CRM Leads',
        moduleIcon: <Target className="h-4 w-4" />,
        moduleColor: '#8b5cf6',
        name,
        status: l.source || undefined,
        updatedAt: toDateString(l.updatedAt),
        href: '/crm',
        hasDetailPage: false,
      });
    });

    // Calendar Events
    (eventsData?.events ?? []).forEach((e) => {
      list.push({
        id: e._id,
        moduleType: 'event',
        moduleName: 'calendar',
        moduleLabel: 'Calendar',
        moduleIcon: <Calendar className="h-4 w-4" />,
        moduleColor: '#0ea5e9',
        name: e.title || 'Event',
        status: e.status,
        updatedAt: toDateString(e.updatedAt || e.startTime),
        href: '/calendar',
        hasDetailPage: false,
      });
    });

    // Files
    (filesData?.files ?? []).forEach((f) => {
      list.push({
        id: f._id,
        moduleType: 'file',
        moduleName: 'files',
        moduleLabel: 'Files',
        moduleIcon: <FileText className="h-4 w-4" />,
        moduleColor: '#64748b',
        name: f.name || f.filename || 'File',
        status: f.signatureStatus || undefined,
        updatedAt: toDateString(f.updatedAt),
        href: '/files',
        hasDetailPage: false,
      });
    });

    // Custom modules
    customRecordQueries.forEach((q, idx) => {
      const module = customModulesForRecords[idx];
      if (!module || q.data?.records == null) return;
      const preset = getPresetById(module.name);
      const color = module.color ?? preset?.color ?? '#0078d4';
      q.data.records.forEach((r: { _id: string; data: Record<string, unknown>; updatedAt?: string }) => {
        const nameField = module.fields?.find((f: { key: string }) => f.key === 'name' || f.key === 'title');
        const name = nameField && r.data[nameField.key] != null
          ? String(r.data[nameField.key])
          : r._id.slice(-6);
        list.push({
          id: r._id,
          moduleType: 'custom',
          moduleName: module.name,
          moduleLabel: module.pluralLabel,
          moduleIcon: <Stack className="h-4 w-4" />,
          moduleColor: color,
          name,
          status: r.data.status != null ? String(r.data.status) : undefined,
          updatedAt: r.updatedAt ?? '',
          href: `/custom/${module.name}`,
          hasDetailPage: false,
        });
      });
    });

    list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return list.slice(0, RECORDS_LIMIT);
  }, [contactsData, assetsData, invoicesData, tasksData, leadsData, eventsData, filesData, customRecordQueries, customModulesForRecords]);

  const isLoading =
    (contactsData === undefined && assetsData === undefined && invoicesData === undefined &&
     tasksData === undefined && leadsData === undefined && eventsData === undefined && filesData === undefined) ||
    customRecordQueries.some((q) => q.isLoading);

  return (
    <ModulePage title="Records">
        <p className="text-sm text-muted-foreground mb-4">Recent activity across contacts, tasks, leads, invoices, files, and more.</p>
        {isLoading ? (
          <PageLoader />
        ) : records.length === 0 ? (
          <Card className="p-8 text-center">
            <Stack className="mx-auto h-12 w-12 text-muted-foreground" />
            <h2 className="mt-4 text-lg font-medium text-foreground">No records yet</h2>
            <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
              Records from Contacts, Tasks, CRM Leads, Invoices, Files, Calendar, and your custom modules will appear here.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/contacts" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-card text-sm font-medium text-foreground hover:bg-muted transition-colors">
                <Users className="h-4 w-4" /> Contacts
              </Link>
              <Link to="/tasks" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-card text-sm font-medium text-foreground hover:bg-muted transition-colors">
                <CheckSquare className="h-4 w-4" /> Tasks
              </Link>
              <Link to="/crm" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-card text-sm font-medium text-foreground hover:bg-muted transition-colors">
                <Target className="h-4 w-4" /> CRM
              </Link>
              <Link to="/invoices" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-card text-sm font-medium text-foreground hover:bg-muted transition-colors">
                <CurrencyDollar className="h-4 w-4" /> Invoices
              </Link>
              <Link to="/files" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-card text-sm font-medium text-foreground hover:bg-muted transition-colors">
                <FileText className="h-4 w-4" /> Files
              </Link>
            </div>
          </Card>
        ) : (
          <Card className="overflow-hidden p-0">
            <ul className="divide-y divide-border">
              {records.map((r) => {
                const rowContent = (
                  <>
                    <div
                      className="flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-white"
                      style={{ backgroundColor: r.moduleColor }}
                    >
                      {r.moduleIcon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{r.name}</p>
                      <p className="text-xs text-muted-foreground flex items-center gap-2">
                        <span className="font-medium" style={{ color: r.moduleColor }}>{r.moduleLabel}</span>
                        {r.status && (
                          <>
                            <span>·</span>
                            <span>{r.status}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex-shrink-0 text-xs text-muted-foreground">
                      {r.updatedAt ? formatRelativeTime(r.updatedAt) : '—'}
                    </div>
                  </>
                );
                return (
                  <li key={`${r.moduleType}-${r.id}`}>
                    {r.hasDetailPage ? (
                      <Link
                        to={r.href}
                        className="flex items-center gap-4 px-4 py-3 hover:bg-muted transition-colors"
                      >
                        {rowContent}
                      </Link>
                    ) : (
                      <div
                        className="flex items-center gap-4 px-4 py-3 cursor-not-allowed opacity-90"
                        title={RECORD_DETAIL_COMING_SOON_TOOLTIP}
                      >
                        {rowContent}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
    </ModulePage>
  );
}

export default RecordsPage;
