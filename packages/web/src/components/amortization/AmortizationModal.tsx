import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/Tabs';
import { toast } from '../../stores/notificationStore';
import type {
  AmortizationSchedule,
  SolveForVariable,
} from '@standard/shared';
import {
  useCalculatePreview,
  useSolveForUnknown,
  useCreateSchedule,
  useUpdateSchedule,
  formatCurrency,
  solveForLabels,
} from '../../services/amortization.api';
import { AmortizationScheduleBuilder } from './AmortizationScheduleBuilder';
import { AmortizationResultsTable } from './AmortizationResultsTable';

interface AmortizationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule?: AmortizationSchedule;
  assetId?: string;
  contractId?: string;
  onSuccess?: () => void;
  initialTab?: 'builder' | 'results';
}

export function AmortizationModal({
  open,
  onOpenChange,
  schedule,
  assetId,
  contractId,
  onSuccess,
  initialTab,
}: AmortizationModalProps) {
  // Default to results tab if viewing existing schedule with computed data
  const defaultTab = initialTab || (schedule?.computedSchedule?.length ? 'results' : 'builder');
  const [activeTab, setActiveTab] = useState<'builder' | 'results'>(defaultTab);

  const [results, setResults] = useState<{
    computedSchedule: any[];
    totalPayments: number;
    totalInterest: number;
    totalPrincipal: number;
    effectiveRate: number;
  } | null>(null);

  // Reset tab and results when modal opens/closes or schedule changes
  useEffect(() => {
    if (open) {
      const tab = initialTab || (schedule?.computedSchedule?.length ? 'results' : 'builder');
      setActiveTab(tab);

      // Populate results from schedule if available
      if (schedule?.computedSchedule?.length) {
        setResults({
          computedSchedule: schedule.computedSchedule,
          totalPayments: schedule.totalPayments || 0,
          totalInterest: schedule.totalInterest || 0,
          totalPrincipal: schedule.totalPrincipal || 0,
          effectiveRate: schedule.effectiveRate || 0,
        });
      } else {
        setResults(null);
      }
    }
  }, [open, schedule, initialTab]);

  const calculatePreview = useCalculatePreview();
  const solveForUnknown = useSolveForUnknown();
  const createSchedule = useCreateSchedule();
  const updateSchedule = useUpdateSchedule();

  const handleCalculate = async (data: any) => {
    try {
      // Convert amount from dollars to cents for the API and ensure defaults
      const events = data.events.map((event: any) => ({
        ...event,
        date: new Date(event.date),
        amount: event.amount ? Math.round(event.amount * 100) : 0, // Convert dollars to cents
        period: event.period || 'monthly', // Default to monthly if not set
        numberOfPayments: event.numberOfPayments || 1,
      }));

      const result = await calculatePreview.mutateAsync({
        compoundingPeriod: data.compoundingPeriod,
        nominalAnnualRate: data.nominalAnnualRate,
        dayCountConvention: data.dayCountConvention,
        events,
      });

      setResults(result);
      setActiveTab('results');
      toast.success(`Generated ${result.computedSchedule.length} payment entries`);
    } catch (error: any) {
      toast.error(error.message || 'Failed to calculate schedule');
    }
  };

  const handleSolve = async (data: any, solveFor: SolveForVariable) => {
    try {
      const events = data.events.map((event: any) => ({
        ...event,
        date: new Date(event.date),
        amount: event.amount ? Math.round(event.amount * 100) : 0, // Convert dollars to cents
        period: event.period || 'monthly',
        numberOfPayments: event.numberOfPayments || 1,
      }));

      const result = await solveForUnknown.mutateAsync({
        compoundingPeriod: data.compoundingPeriod,
        nominalAnnualRate: data.nominalAnnualRate,
        dayCountConvention: data.dayCountConvention,
        events,
        solveFor,
      });

      // Format the result based on what was solved for
      let formattedValue: string;
      if (solveFor === 'rate') {
        formattedValue = `${result.value.toFixed(3)}%`;
      } else if (solveFor === 'term') {
        formattedValue = `${Math.ceil(result.value)} payments`;
      } else {
        formattedValue = formatCurrency(result.value);
      }

      toast.success(`${solveForLabels[solveFor]}: ${formattedValue}`);
    } catch (error: any) {
      toast.error(error.message || 'Failed to solve for unknown');
    }
  };

  const handleSave = async (data: any) => {
    try {
      const events = data.events.map((event: any) => ({
        ...event,
        date: new Date(event.date),
        amount: event.amount ? Math.round(event.amount * 100) : 0, // Convert dollars to cents
        period: event.period || 'monthly',
        numberOfPayments: event.numberOfPayments || 1,
      }));

      const payload = {
        name: data.name,
        label: data.label,
        compoundingPeriod: data.compoundingPeriod,
        nominalAnnualRate: data.nominalAnnualRate,
        dayCountConvention: data.dayCountConvention,
        events,
        assetId,
        contractId,
      };

      if (schedule) {
        await updateSchedule.mutateAsync({
          id: schedule._id,
          ...payload,
        });
        toast.success('Amortization schedule updated');
      } else {
        await createSchedule.mutateAsync(payload);
        toast.success('Amortization schedule created');
      }

      onSuccess?.();
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.message || 'Failed to save schedule');
    }
  };

  // Convert schedule data to form format (converting cents back to dollars for display)
  const initialData = schedule
    ? {
        name: schedule.name,
        label: schedule.label || '',
        compoundingPeriod: schedule.compoundingPeriod,
        nominalAnnualRate: schedule.nominalAnnualRate,
        dayCountConvention: schedule.dayCountConvention,
        events: schedule.events.map((event) => ({
          eventType: event.eventType,
          date: new Date(event.date).toISOString().split('T')[0],
          amount: event.amount ? event.amount / 100 : 0, // Convert cents to dollars for form display
          numberOfPayments: event.numberOfPayments,
          period: event.period,
          memo: event.memo,
          newRate: event.newRate,
        })),
      }
    : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {schedule ? 'Edit Amortization Schedule' : 'New Amortization Schedule'}
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'builder' | 'results')}>
          <TabsList>
            <TabsTrigger value="builder">Builder</TabsTrigger>
            <TabsTrigger value="results" disabled={!results}>
              Results {results && `(${results.computedSchedule.length})`}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="builder" className="mt-4">
            <AmortizationScheduleBuilder
              initialData={initialData}
              onCalculate={handleCalculate}
              onSave={handleSave}
              onSolve={handleSolve}
              isCalculating={calculatePreview.isPending}
              isSaving={createSchedule.isPending || updateSchedule.isPending}
            />
          </TabsContent>

          <TabsContent value="results" className="mt-4">
            {results && (
              <AmortizationResultsTable
                computedSchedule={results.computedSchedule}
                totalPayments={results.totalPayments}
                totalInterest={results.totalInterest}
                totalPrincipal={results.totalPrincipal}
                effectiveRate={results.effectiveRate}
              />
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

export default AmortizationModal;
