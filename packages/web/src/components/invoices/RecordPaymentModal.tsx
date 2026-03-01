import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal, ModalHeader, ModalTitle, ModalBody } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select, TextArea } from '../ui/Form';
import { useRecordPayment } from '../../services/financial.api';
import { toast } from '../../stores/notificationStore';
import { formatCurrency } from '../../lib/utils';
import type { Invoice } from '@standard/shared';

interface RecordPaymentModalProps {
  invoice: Invoice | null;
  isOpen: boolean;
  onClose: () => void;
}

const paymentSchema = z.object({
  amount: z.string().min(1, 'Amount is required'),
  method: z.enum(['card', 'bank_transfer', 'cash', 'check', 'other']),
  notes: z.string().optional(),
});

type PaymentFormData = z.infer<typeof paymentSchema>;

const methodOptions = [
  { value: 'card', label: 'Credit/Debit Card' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'cash', label: 'Cash' },
  { value: 'check', label: 'Check' },
  { value: 'other', label: 'Other' },
];

export function RecordPaymentModal({ invoice, isOpen, onClose }: RecordPaymentModalProps) {
  const recordPaymentMutation = useRecordPayment();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount: invoice ? (invoice.amountDue / 100).toFixed(2) : '',
      method: 'bank_transfer',
      notes: '',
    },
  });

  const onSubmit = async (data: PaymentFormData) => {
    if (!invoice) return;

    try {
      await recordPaymentMutation.mutateAsync({
        invoiceId: invoice._id,
        amount: Math.round(parseFloat(data.amount) * 100), // Convert to cents
        method: data.method,
        notes: data.notes,
      });
      toast.success('Payment recorded successfully');
      handleClose();
    } catch (error) {
      toast.error('Failed to record payment');
    }
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  if (!invoice) return null;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="md">
      <ModalHeader>
        <ModalTitle>Record Payment</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="mb-4 p-4 bg-background rounded-lg border border-border">
          <p className="text-sm text-muted-foreground">Invoice #{invoice.invoiceNumber}</p>
          <p className="text-lg font-semibold text-foreground">
            Amount Due: {formatCurrency(invoice.amountDue)}
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            type="number"
            step="0.01"
            label="Amount"
            error={errors.amount?.message}
            required
            {...register('amount')}
          />

          <Select
            label="Payment Method"
            options={methodOptions}
            error={errors.method?.message}
            required
            {...register('method')}
          />

          <TextArea
            label="Notes"
            placeholder="Payment notes (optional)"
            rows={2}
            {...register('notes')}
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting || recordPaymentMutation.isPending}>
              Record Payment
            </Button>
          </div>
        </form>
      </ModalBody>
    </Modal>
  );
}
