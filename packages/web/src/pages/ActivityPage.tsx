import { useState, useMemo } from 'react';
import { useActivity } from '../services/dashboard.api';
import { formatRelativeTime } from '../lib/utils';
import { ActivityItem, ActivityGroup, ActivityEmpty } from '../components/ui/ActivityItem';
import { FilterBar } from '../components/ui/FilterBar';
import { ModulePage } from '../components/modules/_shared';
import {
  Calendar,
  CheckSquare,
  CurrencyDollar,
  FileText,
  Lightning,
  Package,
  Pulse,
  Target,
  Users,
} from '@phosphor-icons/react';

// Entity type config
const entityConfig: Record<string, { icon: React.ElementType; color: string }> = {
  task: { icon: CheckSquare, color: '#f59e0b' },
  contact: { icon: Users, color: '#3b82f6' },
  lead: { icon: Target, color: '#8b5cf6' },
  invoice: { icon: CurrencyDollar, color: '#22c55e' },
  document: { icon: FileText, color: '#64748b' },
  event: { icon: Calendar, color: '#0ea5e9' },
  workflow: { icon: Lightning, color: '#ec4899' },
  workflow_instance: { icon: Lightning, color: '#ec4899' },
  asset: { icon: Package, color: '#14b8a6' },
  form: { icon: FileText, color: '#8b5cf6' },
};

const getEntityConfig = (type: string) => entityConfig[type] || { icon: Pulse, color: '#6b7280' };

const getActivityLink = (item: { entityType: string; entityId: string }): string | null => {
  const links: Record<string, string> = {
    task: `/tasks/${item.entityId}`,
    contact: `/contacts/${item.entityId}`,
    invoice: `/invoices/${item.entityId}`,
    workflow_instance: `/workflows/instances/${item.entityId}`,
  };
  return links[item.entityType] || null;
};

export default function ActivityPage() {
  const [hours, setHours] = useState(72);
  const [search, setSearch] = useState('');
  const { data, isLoading } = useActivity({ hours, limit: 100 });

  const items = data?.items || [];

  // Filter and group
  const filteredItems = useMemo(() => {
    if (!search) return items;
    const q = search.toLowerCase();
    return items.filter(
      (item) =>
        item.description.toLowerCase().includes(q) ||
        item.entityType.toLowerCase().includes(q) ||
        item.user?.name?.toLowerCase().includes(q)
    );
  }, [items, search]);

  const groupedItems = useMemo(() => {
    const groups: Record<string, typeof filteredItems> = {};
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    filteredItems.forEach((item) => {
      const date = new Date(item.timestamp);
      let label: string;
      if (date.toDateString() === today.toDateString()) {
        label = 'Today';
      } else if (date.toDateString() === yesterday.toDateString()) {
        label = 'Yesterday';
      } else {
        label = date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
      }
      if (!groups[label]) groups[label] = [];
      groups[label].push(item);
    });
    return groups;
  }, [filteredItems]);

  return (
    <ModulePage
      title="Activity"
      toolbar={<FilterBar><FilterBar.Search value={search} onChange={setSearch} placeholder="Search activity..." /></FilterBar>}
    >
      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/50 border-t-white" />
          </div>
        ) : filteredItems.length === 0 ? (
          <ActivityEmpty
            icon={<Pulse className="h-10 w-10" />}
            title="No activity found"
            description="Activity from your team will appear here."
          />
        ) : (
          <>
            {Object.entries(groupedItems).map(([label, dateItems]) => (
              <ActivityGroup key={label} label={label}>
                {dateItems.map((item) => {
                  const config = getEntityConfig(item.entityType);
                  const Icon = config.icon;
                  return (
                    <ActivityItem
                      key={item.id}
                      icon={<Icon className="h-3 w-3" />}
                      iconColor={config.color}
                      title={item.description}
                      actor={item.user?.name}
                      timestamp={formatRelativeTime(item.timestamp)}
                      href={getActivityLink(item) || undefined}
                    />
                  );
                })}
              </ActivityGroup>
            ))}

            {/* Load more */}
            <div className="text-center py-4">
              <button
                onClick={() => setHours((h) => h + 72)}
                className="text-sm text-muted-foreground hover:text-white transition-colors"
              >
                Load older activity
              </button>
            </div>
          </>
        )}
      </div>
    </ModulePage>
  );
}
