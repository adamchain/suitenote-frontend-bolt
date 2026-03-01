import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { format } from 'date-fns';
import {
  Plus,
  Trash2,
  Calculator,
  Save,
  ChevronDown,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import type {
  AmortizationEvent,
  CompoundingPeriod,
  DayCountConvention,
  PaymentPeriod,
  SolveForVariable,
} from '@standard/shared';
import {
  eventTypeLabels,
  periodLabels,
  compoundingLabels,
  dayCountLabels,
  solveForLabels,
} from '../../services/amortization.api';

interface ScheduleFormData {
  name: string;
  label: string;
  compoundingPeriod: CompoundingPeriod;
  nominalAnnualRate: number;
  dayCountConvention: DayCountConvention;
  events: Array<{
    eventType: AmortizationEvent['eventType'];
    date: string;
    amount: number;
    numberOfPayments?: number;
    period?: PaymentPeriod;
    memo?: string;
    newRate?: number;
  }>;
}

interface AmortizationScheduleBuilderProps {
  initialData?: Partial<ScheduleFormData>;
  onCalculate: (data: ScheduleFormData) => void;
  onSave?: (data: ScheduleFormData) => void;
  onSolve?: (data: ScheduleFormData, solveFor: SolveForVariable) => void;
  isCalculating?: boolean;
  isSaving?: boolean;
}

const eventTypes: AmortizationEvent['eventType'][] = [
  'lease',
  'loan',
  'payment',
  'commission',
  'balloon',
  'rate_change',
  'skip',
];

const periods: PaymentPeriod[] = ['monthly', 'quarterly', 'semi_annual', 'annual'];

const compoundingPeriods: CompoundingPeriod[] = [
  'daily',
  'monthly',
  'quarterly',
  'semi_annual',
  'annual',
];

const dayCountConventions: DayCountConvention[] = [
  '30_360',
  'actual_360',
  'actual_365',
  'actual_actual',
];

const solveForOptions: SolveForVariable[] = [
  'payment',
  'rate',
  'term',
  'principal',
  'balloon',
];

export function AmortizationScheduleBuilder({
  initialData,
  onCalculate,
  onSave,
  onSolve,
  isCalculating = false,
  isSaving = false,
}: AmortizationScheduleBuilderProps) {
  const { control, register, handleSubmit, watch } = useForm<ScheduleFormData>({
    defaultValues: {
      name: initialData?.name || 'New Schedule',
      label: initialData?.label || '',
      compoundingPeriod: initialData?.compoundingPeriod || 'monthly',
      nominalAnnualRate: initialData?.nominalAnnualRate || 0,
      dayCountConvention: initialData?.dayCountConvention || '30_360',
      events: initialData?.events || [
        {
          eventType: 'loan',
          date: format(new Date(), 'yyyy-MM-dd'),
          amount: 0,
          numberOfPayments: 1,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'events',
  });

  const watchEvents = watch('events');

  const addEvent = () => {
    append({
      eventType: 'payment',
      date: format(new Date(), 'yyyy-MM-dd'),
      amount: 0,
      numberOfPayments: 1,
      period: 'monthly',
    });
  };

  const handleCalculate = handleSubmit((data) => {
    onCalculate(data);
  });

  const handleSave = handleSubmit((data) => {
    if (onSave) {
      onSave(data);
    }
  });

  const handleSolveFor = (solveFor: SolveForVariable) => {
    handleSubmit((data) => {
      if (onSolve) {
        onSolve(data, solveFor);
      }
    })();
  };

  // Check if event type needs number of payments and period
  const needsRecurring = (eventType: AmortizationEvent['eventType']) => {
    return ['payment', 'skip'].includes(eventType);
  };

  // Check if event type is a rate change
  const isRateChange = (eventType: AmortizationEvent['eventType']) => {
    return eventType === 'rate_change';
  };

  return (
    <div className="space-y-4">
      {/* Header Settings */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Schedule Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Schedule Name</Label>
              <Input
                id="name"
                {...register('name')}
                placeholder="Enter schedule name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="compoundingPeriod">Compounding Period</Label>
              <Controller
                name="compoundingPeriod"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {compoundingPeriods.map((period) => (
                        <SelectItem key={period} value={period}>
                          {compoundingLabels[period]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="nominalAnnualRate">Nominal Annual Rate (%)</Label>
              <Input
                id="nominalAnnualRate"
                type="number"
                step="0.001"
                {...register('nominalAnnualRate', { valueAsNumber: true })}
                placeholder="0.000"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dayCountConvention">Day Count Convention</Label>
              <Controller
                name="dayCountConvention"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {dayCountConventions.map((convention) => (
                        <SelectItem key={convention} value={convention}>
                          {dayCountLabels[convention]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Events Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Events</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead className="w-36">Event Type</TableHead>
                  <TableHead className="w-36">Date</TableHead>
                  <TableHead className="w-36">Amount</TableHead>
                  <TableHead className="w-24">Number</TableHead>
                  <TableHead className="w-32">Period</TableHead>
                  <TableHead>Memo</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fields.map((field, index) => (
                  <TableRow key={field.id}>
                    <TableCell className="font-medium">{index + 1}</TableCell>
                    <TableCell>
                      <Controller
                        name={`events.${index}.eventType`}
                        control={control}
                        render={({ field: selectField }) => (
                          <Select
                            value={selectField.value}
                            onValueChange={selectField.onChange}
                          >
                            <SelectTrigger className="h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {eventTypes.map((type) => (
                                <SelectItem key={type} value={type}>
                                  {eventTypeLabels[type]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="date"
                        className="h-8"
                        {...register(`events.${index}.date`)}
                      />
                    </TableCell>
                    <TableCell>
                      {isRateChange(watchEvents[index]?.eventType) ? (
                        <Input
                          type="number"
                          step="0.001"
                          className="h-8"
                          placeholder="New Rate %"
                          {...register(`events.${index}.newRate`, {
                            valueAsNumber: true,
                          })}
                        />
                      ) : (
                        <Input
                          type="number"
                          step="0.01"
                          className="h-8"
                          placeholder="0.00"
                          {...register(`events.${index}.amount`, {
                            valueAsNumber: true,
                          })}
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      {needsRecurring(watchEvents[index]?.eventType) && (
                        <Input
                          type="number"
                          className="h-8"
                          {...register(`events.${index}.numberOfPayments`, {
                            valueAsNumber: true,
                          })}
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      {needsRecurring(watchEvents[index]?.eventType) && (
                        <Controller
                          name={`events.${index}.period`}
                          control={control}
                          render={({ field: selectField }) => (
                            <Select
                              value={selectField.value || 'monthly'}
                              onValueChange={selectField.onChange}
                            >
                              <SelectTrigger className="h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {periods.map((period) => (
                                  <SelectItem key={period} value={period}>
                                    {periodLabels[period]}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      <Input
                        className="h-8"
                        placeholder="Optional memo"
                        {...register(`events.${index}.memo`)}
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => remove(index)}
                        disabled={fields.length <= 1}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={addEvent}
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Event
          </Button>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-2">
        <Button onClick={handleCalculate} disabled={isCalculating}>
          <Calculator className="h-4 w-4 mr-2" />
          {isCalculating ? 'Calculating...' : 'Calculate'}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">
              Solve For
              <ChevronDown className="h-4 w-4 ml-2" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {solveForOptions.map((option) => (
              <DropdownMenuItem
                key={option}
                onClick={() => handleSolveFor(option)}
              >
                {solveForLabels[option]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {onSave && (
          <Button variant="secondary" onClick={handleSave} disabled={isSaving}>
            <Save className="h-4 w-4 mr-2" />
            {isSaving ? 'Saving...' : 'Save Schedule'}
          </Button>
        )}
      </div>
    </div>
  );
}

export default AmortizationScheduleBuilder;
