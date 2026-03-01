import { format } from 'date-fns';
import { Download } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import type { ComputedPayment } from '@standard/shared';
import { formatCurrency, formatPercent, eventTypeLabels } from '../../services/amortization.api';

interface AmortizationResultsTableProps {
  computedSchedule: ComputedPayment[];
  totalPayments: number;
  totalInterest: number;
  totalPrincipal: number;
  effectiveRate?: number;
  onExportCSV?: () => void;
}

export function AmortizationResultsTable({
  computedSchedule,
  totalPayments,
  totalInterest,
  totalPrincipal,
  effectiveRate,
  onExportCSV,
}: AmortizationResultsTableProps) {
  const handleExportCSV = () => {
    if (onExportCSV) {
      onExportCSV();
      return;
    }

    // Default CSV export
    const headers = ['#', 'Date', 'Payment', 'Interest', 'Principal', 'Balance', 'Type', 'Memo'];
    const rows = computedSchedule.map((payment) => [
      payment.paymentNumber,
      format(new Date(payment.date), 'MM/dd/yyyy'),
      (payment.payment / 100).toFixed(2),
      (payment.interest / 100).toFixed(2),
      (payment.principal / 100).toFixed(2),
      (payment.balance / 100).toFixed(2),
      eventTypeLabels[payment.eventType as keyof typeof eventTypeLabels] || payment.eventType,
      payment.memo || '',
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
      '',
      `"Total Payments","${(totalPayments / 100).toFixed(2)}"`,
      `"Total Interest","${(totalInterest / 100).toFixed(2)}"`,
      `"Total Principal","${(totalPrincipal / 100).toFixed(2)}"`,
      effectiveRate ? `"Effective Rate","${effectiveRate.toFixed(3)}%"` : '',
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `amortization-schedule-${format(new Date(), 'yyyy-MM-dd')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!computedSchedule || computedSchedule.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <p>No schedule calculated yet. Add events and click Calculate to see results.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">Total Payments</div>
            <div className="text-2xl font-bold">{formatCurrency(totalPayments)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">Total Interest</div>
            <div className="text-2xl font-bold text-red-600">{formatCurrency(totalInterest)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">Total Principal</div>
            <div className="text-2xl font-bold text-green-600">{formatCurrency(totalPrincipal)}</div>
          </CardContent>
        </Card>
        {effectiveRate !== undefined && isFinite(effectiveRate) && effectiveRate !== 0 && (
          <Card>
            <CardContent className="pt-4">
              <div className="text-sm text-muted-foreground">Effective Rate (APR)</div>
              <div className="text-2xl font-bold">{formatPercent(effectiveRate)}</div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Results Table */}
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Payment Schedule</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto max-h-[500px]">
            <Table>
              <TableHeader className="sticky top-0 bg-background">
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead className="w-28">Date</TableHead>
                  <TableHead className="w-28 text-right">Payment</TableHead>
                  <TableHead className="w-28 text-right">Interest</TableHead>
                  <TableHead className="w-28 text-right">Principal</TableHead>
                  <TableHead className="w-32 text-right">Balance</TableHead>
                  <TableHead className="w-24">Type</TableHead>
                  <TableHead>Memo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {computedSchedule.map((payment, index) => (
                  <TableRow
                    key={index}
                    className={
                      payment.eventType === 'loan' || payment.eventType === 'lease'
                        ? 'bg-blue-50 dark:bg-blue-950'
                        : payment.eventType === 'balloon'
                        ? 'bg-yellow-50 dark:bg-yellow-950'
                        : payment.eventType === 'rate_change'
                        ? 'bg-purple-50 dark:bg-purple-950'
                        : payment.eventType === 'skip'
                        ? 'bg-gray-50 dark:bg-gray-800'
                        : ''
                    }
                  >
                    <TableCell className="font-mono text-sm">
                      {payment.paymentNumber}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {format(new Date(payment.date), 'MM/dd/yyyy')}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {payment.payment > 0 ? formatCurrency(payment.payment) : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-red-600">
                      {payment.interest !== 0
                        ? formatCurrency(Math.abs(payment.interest))
                        : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-green-600">
                      {payment.principal !== 0
                        ? formatCurrency(Math.abs(payment.principal))
                        : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm font-medium">
                      {formatCurrency(payment.balance)}
                    </TableCell>
                    <TableCell className="text-xs">
                      <span
                        className={`px-2 py-1 rounded-full text-xs ${
                          payment.eventType === 'payment'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : payment.eventType === 'loan' || payment.eventType === 'lease'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                            : payment.eventType === 'commission'
                            ? 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200'
                            : payment.eventType === 'balloon'
                            ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                            : payment.eventType === 'rate_change'
                            ? 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
                            : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
                        }`}
                      >
                        {eventTypeLabels[payment.eventType as keyof typeof eventTypeLabels] ||
                          payment.eventType}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {payment.memo || ''}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default AmortizationResultsTable;
