import { useForm, useFieldArray } from 'react-hook-form';
import { useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { Modal, ModalHeader, ModalTitle, ModalBody } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, TextArea } from '../ui/Form';
import { useCreateInvoice, useSendInvoice, type CreateInvoiceInput } from '../../services/financial.api';
import { useContacts } from '../../services/contacts.api';
import { toast } from '../../stores/notificationStore';
import { formatCurrency, cn } from '../../lib/utils';
import { CaretDown, Envelope, Eye, EyeSlash, MagnifyingGlass, PaperPlaneTilt, Plus, Trash, User, X } from '@phosphor-icons/react';

const lineItemSchema = z.object({
  description: z.string().min(1, 'Description is required'),
  quantity: z.coerce.number().min(0.01, 'Quantity must be at least 0.01'),
  unitPrice: z.string().min(1, 'Price is required'), // Stored as dollars in form
});

const createInvoiceSchema = z.object({
  recipientType: z.enum(['contact', 'external']),
  contactId: z.string().optional(),
  recipientEmail: z.string().optional(),
  recipientName: z.string().optional(),
  issueDate: z.string().min(1, 'Issue date is required'),
  dueDate: z.string().min(1, 'Due date is required'),
  lineItems: z.array(lineItemSchema).min(1, 'At least one line item is required'),
  paymentTerms: z.string().optional(),
  notes: z.string().optional(),
  portalVisible: z.boolean().optional(),
}).refine(
  (data) => {
    if (data.recipientType === 'contact') {
      return !!data.contactId;
    }
    if (data.recipientType === 'external') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return data.recipientEmail && emailRegex.test(data.recipientEmail);
    }
    return false;
  },
  { message: 'Please select a contact or enter a valid email address', path: ['recipientEmail'] }
);

type CreateInvoiceFormData = z.infer<typeof createInvoiceSchema>;

interface CreateInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (invoiceId: string) => void;
}

export function CreateInvoiceModal({ isOpen, onClose, onSuccess }: CreateInvoiceModalProps) {
  const createMutation = useCreateInvoice();
  const sendMutation = useSendInvoice();
  const isSubmittingRef = useRef(false);
  const { data: contactsData } = useContacts({ limit: 200 });
  const [sendAfterCreate, setSendAfterCreate] = useState(false);

  const [contactSearch, setContactSearch] = useState('');
  const [showContactDropdown, setShowContactDropdown] = useState(false);

  const today = format(new Date(), 'yyyy-MM-dd');
  const dueDate = format(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd');

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateInvoiceFormData>({
    resolver: zodResolver(createInvoiceSchema),
    defaultValues: {
      recipientType: 'contact',
      contactId: '',
      recipientEmail: '',
      recipientName: '',
      issueDate: today,
      dueDate,
      lineItems: [
        { description: '', quantity: 1, unitPrice: '0.00' },
      ],
      paymentTerms: 'Net 30',
      notes: '',
      portalVisible: true,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'lineItems',
  });

  const lineItems = watch('lineItems');
  const recipientType = watch('recipientType');
  const selectedContactId = watch('contactId');

  const subtotal = lineItems?.reduce((sum, item) => {
    const qty = parseFloat(String(item.quantity)) || 0;
    const price = parseFloat(String(item.unitPrice)) || 0;
    return sum + qty * price;
  }, 0) ?? 0;

  const contacts = contactsData?.contacts || [];

  // Filter contacts based on search
  const filteredContacts = contacts.filter((c) => {
    if (!contactSearch) return true;
    const name = `${c.attributes.firstName || ''} ${c.attributes.lastName || ''}`.toLowerCase();
    const email = (c.attributes.email || '').toLowerCase();
    return name.includes(contactSearch.toLowerCase()) || email.includes(contactSearch.toLowerCase());
  });

  // Get selected contact display
  const selectedContact = contacts.find((c) => c._id === selectedContactId);
  const selectedContactDisplay = selectedContact
    ? `${selectedContact.attributes.firstName || ''} ${selectedContact.attributes.lastName || ''}`.trim() || selectedContact.attributes.email || selectedContact._id
    : '';

  const handleSelectContact = (contactId: string) => {
    setValue('contactId', contactId);
    setValue('recipientType', 'contact');
    setShowContactDropdown(false);
    setContactSearch('');
  };

  const handleClearContact = () => {
    setValue('contactId', '');
    setContactSearch('');
  };

  const doSubmit = async (data: CreateInvoiceFormData, shouldSend: boolean) => {
    // Prevent double submission with ref guard
    if (isSubmittingRef.current || createMutation.isPending || sendMutation.isPending) return;
    isSubmittingRef.current = true;
    setSendAfterCreate(shouldSend);

    try {
      const input: CreateInvoiceInput = {
        contactId: data.recipientType === 'contact' ? data.contactId : undefined,
        recipientEmail: data.recipientType === 'external' ? data.recipientEmail : undefined,
        recipientName: data.recipientType === 'external' ? data.recipientName : undefined,
        issueDate: data.issueDate,
        dueDate: data.dueDate,
        lineItems: data.lineItems.map((item) => ({
          description: item.description,
          quantity: parseFloat(String(item.quantity)) || 0,
          unitPrice: Math.round((parseFloat(String(item.unitPrice)) || 0) * 100), // Convert to cents
          taxRate: 0,
        })),
        paymentTerms: data.paymentTerms || undefined,
        notes: data.notes || undefined,
        portalVisible: data.recipientType === 'contact' ? data.portalVisible : false,
      };

      const invoice = await createMutation.mutateAsync(input);

      if (shouldSend) {
        try {
          const result = await sendMutation.mutateAsync(invoice._id);
          if ((result as { emailSent?: boolean }).emailSent) {
            toast.success('Invoice created and sent');
          } else {
            toast.success('Invoice created and marked as sent (no email on file)');
          }
        } catch (sendError) {
          // Invoice was created, but sending failed
          toast.error('Invoice created but failed to send. You can send it from the invoice page.');
          console.error('[CreateInvoiceModal] Send invoice error:', sendError);
        }
      } else {
        toast.success('Invoice created as draft');
      }

      handleClose();
      onSuccess?.(invoice._id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create invoice');
    } finally {
      isSubmittingRef.current = false;
      setSendAfterCreate(false);
    }
  };

  const handleClose = () => {
    isSubmittingRef.current = false;
    setSendAfterCreate(false);
    setContactSearch('');
    setShowContactDropdown(false);
    reset({
      recipientType: 'contact',
      contactId: '',
      recipientEmail: '',
      recipientName: '',
      issueDate: today,
      dueDate,
      lineItems: [{ description: '', quantity: 1, unitPrice: '0.00' }],
      paymentTerms: 'Net 30',
      notes: '',
      portalVisible: true,
    });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="lg">
      <ModalHeader>
        <ModalTitle>Create Invoice</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
          {/* Recipient Type Tabs */}
          <div className="flex gap-2 mb-2">
            <button
              type="button"
              onClick={() => setValue('recipientType', 'contact')}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors',
                recipientType === 'contact'
                  ? 'bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-blue-400'
                  : 'bg-background border-border text-muted-foreground hover:border-zinc-500 dark:hover:border-zinc-600'
              )}
            >
              <User className="h-4 w-4" />
              Existing Contact
            </button>
            <button
              type="button"
              onClick={() => setValue('recipientType', 'external')}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors',
                recipientType === 'external'
                  ? 'bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-blue-400'
                  : 'bg-background border-border text-muted-foreground hover:border-zinc-500 dark:hover:border-zinc-600'
              )}
            >
              <Envelope className="h-4 w-4" />
              Custom Email
            </button>
          </div>

          {/* Contact Selection (searchable) */}
          {recipientType === 'contact' && (
            <div className="space-y-2">
              <label className="block text-sm font-medium text-foreground">
                Bill To <span className="text-red-500">*</span>
              </label>

              {/* Selected contact chip */}
              {selectedContact && (
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 border border-blue-500/20 rounded-full text-sm text-blue-600 dark:text-blue-400">
                    <div className="w-6 h-6 rounded-full bg-blue-500/20 flex items-center justify-center text-xs font-medium">
                      {(selectedContact.attributes.firstName?.[0] || selectedContact.attributes.email?.[0] || '?').toUpperCase()}
                    </div>
                    <span>{selectedContactDisplay}</span>
                    {selectedContact.attributes.email && (
                      <span className="text-muted-foreground text-xs">({selectedContact.attributes.email})</span>
                    )}
                    <button
                      type="button"
                      onClick={handleClearContact}
                      className="ml-1 hover:text-blue-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Contact search dropdown */}
              {!selectedContact && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowContactDropdown(!showContactDropdown)}
                    className="w-full flex items-center justify-between px-3 py-2 border border-border rounded-lg text-left text-sm bg-background focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  >
                    <span className="text-muted-foreground">Search contacts...</span>
                    <CaretDown className="h-4 w-4 text-muted-foreground" />
                  </button>

                  {showContactDropdown && (
                    <div className="absolute z-10 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-64 overflow-hidden">
                      <div className="p-2 border-b border-border">
                        <div className="relative">
                          <MagnifyingGlass className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <input
                            type="text"
                            value={contactSearch}
                            onChange={(e) => setContactSearch(e.target.value)}
                            placeholder="Search by name or email..."
                            className="w-full pl-8 pr-3 py-1.5 text-sm text-foreground bg-background border border-border rounded focus:outline-none focus:ring-1 focus:ring-blue-500/50 placeholder:text-muted-foreground"
                            autoFocus
                            onClick={(e) => e.stopPropagation()}
                          />
                        </div>
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        {filteredContacts.length === 0 ? (
                          <div className="p-3 text-sm text-muted-foreground text-center">
                            {contactSearch ? 'No contacts found' : 'No contacts available'}
                          </div>
                        ) : (
                          filteredContacts.map((contact) => (
                            <button
                              key={contact._id}
                              type="button"
                              onClick={() => handleSelectContact(contact._id)}
                              className="w-full flex items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent transition-colors"
                            >
                              <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400 text-xs font-medium flex-shrink-0">
                                {(contact.attributes.firstName?.[0] || contact.attributes.email?.[0] || '?').toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-foreground truncate">
                                  {`${contact.attributes.firstName || ''} ${contact.attributes.lastName || ''}`.trim() || 'Unnamed'}
                                </p>
                                {contact.attributes.email && (
                                  <p className="text-xs text-muted-foreground truncate">
                                    {contact.attributes.email}
                                  </p>
                                )}
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                      <div className="p-2 border-t border-border">
                        <button
                          type="button"
                          onClick={() => {
                            setShowContactDropdown(false);
                            setValue('recipientType', 'external');
                          }}
                          className="w-full py-1.5 text-xs text-muted-foreground hover:text-foreground flex items-center justify-center gap-1"
                        >
                          <Envelope className="h-3.5 w-3.5" />
                          Or send to custom email instead
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {errors.contactId && (
                <p className="text-xs text-red-400">{errors.contactId.message}</p>
              )}
            </div>
          )}

          {/* External Email Input */}
          {recipientType === 'external' && (
            <div className="space-y-3">
              <div className="p-3 bg-amber-100 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/20 rounded-lg">
                <p className="text-sm text-amber-800 dark:text-amber-400">
                  Invoices sent to custom emails won't appear in the client portal. The recipient will receive an email with a payment link.
                </p>
              </div>

              <Input
                label="Recipient Email"
                type="email"
                placeholder="email@example.com"
                required
                error={errors.recipientEmail?.message}
                {...register('recipientEmail')}
              />

              <Input
                label="Recipient Name (optional)"
                placeholder="John Smith"
                {...register('recipientName')}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Input
              type="date"
              label="Issue Date"
              error={errors.issueDate?.message}
              required
              {...register('issueDate')}
            />
            <Input
              type="date"
              label="Due Date"
              error={errors.dueDate?.message}
              required
              {...register('dueDate')}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label">Line Items</label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => append({ description: '', quantity: 1, unitPrice: '0.00' })}
              >
                Add Item
              </Button>
            </div>

            <div className="space-y-3">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="flex gap-3 items-start p-3 bg-background rounded-lg border border-border"
                >
                  <div className="flex-1 min-w-0 grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <input
                        placeholder="Description"
                        className="w-full px-3 py-2 text-sm text-foreground bg-card border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/50 placeholder:text-muted-foreground"
                        {...register(`lineItems.${index}.description`)}
                      />
                      {errors.lineItems?.[index]?.description && (
                        <p className="text-xs text-red-400 mt-1">{errors.lineItems[index]?.description?.message}</p>
                      )}
                    </div>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Qty"
                      {...register(`lineItems.${index}.quantity`)}
                    />
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Price"
                      {...register(`lineItems.${index}.unitPrice`)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(index)}
                    disabled={fields.length === 1}
                    aria-label="Remove line item"
                    className="text-muted-foreground hover:text-red-400"
                  >
                    <Trash className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            {errors.lineItems?.root && (
              <p className="text-xs text-red-400 mt-1">{errors.lineItems.root.message}</p>
            )}
          </div>

          <div className="p-3 bg-background rounded-lg border border-border">
            <p className="text-sm font-semibold text-foreground">
              Subtotal: {formatCurrency(Math.round(subtotal * 100))}
            </p>
          </div>

          <Input
            label="Payment Terms"
            placeholder="e.g., Net 30"
            {...register('paymentTerms')}
          />

          <TextArea
            label="Notes"
            placeholder="Optional notes for the invoice"
            rows={2}
            {...register('notes')}
          />

          {/* Portal Visibility Toggle - only for contacts */}
          {recipientType === 'contact' && (
            <div className="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
              <div className="flex items-center gap-3">
                {watch('portalVisible') ? (
                  <Eye className="h-5 w-5 text-green-500" />
                ) : (
                  <EyeSlash className="h-5 w-5 text-muted-foreground" />
                )}
                <div>
                  <p className="text-sm font-medium text-foreground">Client Portal Visibility</p>
                  <p className="text-xs text-muted-foreground">
                    {watch('portalVisible')
                      ? 'This invoice will be visible in the client portal'
                      : 'This invoice is hidden from the client portal'}
                  </p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  {...register('portalVisible')}
                />
                <div className="w-11 h-6 bg-zinc-300 dark:bg-zinc-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
              </label>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleSubmit((data) => doSubmit(data, false))}
              isLoading={(isSubmitting || createMutation.isPending) && !sendAfterCreate}
              disabled={isSubmitting || createMutation.isPending || sendMutation.isPending}
            >
              Save as Draft
            </Button>
            <Button
              type="button"
              onClick={handleSubmit((data) => doSubmit(data, true))}
              isLoading={(isSubmitting || createMutation.isPending || sendMutation.isPending) && sendAfterCreate}
              disabled={isSubmitting || createMutation.isPending || sendMutation.isPending}
              leftIcon={<PaperPlaneTilt className="h-4 w-4" />}
            >
              Create & Send
            </Button>
          </div>
        </form>
      </ModalBody>
    </Modal>
  );
}
