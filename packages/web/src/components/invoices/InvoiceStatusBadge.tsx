import { cn } from '../../lib/utils';
import type { InvoiceStatus } from '@standard/shared';

interface InvoiceStatusBadgeProps {
  status: InvoiceStatus;
  className?: string;
}

const statusConfig: Record<InvoiceStatus, { bg: string; text: string; label: string }> = {
  draft: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Draft' },
  sent: { bg: 'bg-primary-100', text: 'text-blue-800', label: 'Sent' },
  viewed: { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Viewed' },
  partial: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Partial' },
  paid: { bg: 'bg-green-100', text: 'text-green-800', label: 'Paid' },
  overdue: { bg: 'bg-red-100', text: 'text-red-800', label: 'Overdue' },
  cancelled: { bg: 'bg-gray-100', text: 'text-gray-600', label: 'Cancelled' },
  refunded: { bg: 'bg-orange-100', text: 'text-orange-800', label: 'Refunded' },
};

export function InvoiceStatusBadge({ status, className }: InvoiceStatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.draft;

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold',
        config.bg,
        config.text,
        className
      )}
    >
      {config.label}
    </span>
  );
}
