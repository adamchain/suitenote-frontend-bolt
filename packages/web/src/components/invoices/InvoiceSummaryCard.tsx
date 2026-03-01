import { formatCurrency } from '../../lib/utils';
import type { FinancialSummary } from '../../services/financial.api';
import { StatCard, StatCardGrid } from '../ui/StatCard';
import { CheckCircle, CurrencyDollar, WarningCircle } from '@phosphor-icons/react';

interface InvoiceSummaryCardProps {
  summary: FinancialSummary | undefined;
  isLoading?: boolean;
}

export function InvoiceSummaryCard({ summary, isLoading }: InvoiceSummaryCardProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-card rounded-lg border border-border p-4 animate-pulse">
            <div className="h-3 bg-muted rounded w-24 mb-3" />
            <div className="h-7 bg-muted rounded w-32" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <StatCardGrid columns={3} className="mb-6">
      <StatCard
        label="Total Outstanding"
        value={formatCurrency(summary?.totalOutstanding ?? 0)}
        icon={<CurrencyDollar className="h-5 w-5" weight="fill" />}
        iconColor="blue"
      />
      <StatCard
        label="Overdue"
        value={formatCurrency(summary?.totalOverdue ?? 0)}
        icon={<WarningCircle className="h-5 w-5" weight="fill" />}
        iconColor="red"
        className={(summary?.totalOverdue ?? 0) > 0 ? 'border-red-500/50' : ''}
      />
      <StatCard
        label="Paid This Month"
        value={formatCurrency(summary?.totalPaidThisMonth ?? 0)}
        icon={<CheckCircle className="h-5 w-5" weight="fill" />}
        iconColor="green"
      />
    </StatCardGrid>
  );
}
