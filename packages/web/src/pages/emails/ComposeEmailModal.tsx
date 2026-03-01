import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Form';
import { useEmailTemplates, useGmailStatus, useSendGmail, useSendMessage } from '../../services/emails.api';
import { useContacts } from '../../services/contacts.api';
import { useEmailLists, useEmailListEmails, type EmailList } from '../../services/emailLists.api';
import { toast } from '../../stores/notificationStore';
import { cn } from '../../lib/utils';
import { CaretDown, Envelope, MagnifyingGlass, PaperPlaneTilt, User, Browser, UsersThree, X } from '@phosphor-icons/react';

const DRAFT_STORAGE_KEY = 'email-compose-draft';

interface ComposeEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultRecipient?: {
    type: 'contact' | 'external';
    contactId?: string;
    email?: string;
    name?: string;
  };
  // For sending to an email list
  defaultEmailList?: EmailList;
  // For replying to a thread
  replyContext?: {
    threadId: string;
    to: string;
    subject: string;
    contactId?: string;
  };
}

const formSchema = z.object({
  recipientType: z.enum(['contact', 'external', 'mixed']),
  contactIds: z.array(z.string()).optional(), // Multiple contacts
  externalEmail: z.string().optional(), // Can be comma-separated emails
  subject: z.string().min(1, 'Subject is required'),
  body: z.string().min(1, 'Message body is required'),
  templateId: z.string().optional(),
}).refine(
  (data) => {
    if (data.recipientType === 'contact') return data.contactIds && data.contactIds.length > 0;
    if (data.recipientType === 'external') {
      if (!data.externalEmail) return false;
      // Validate each email in comma-separated list
      const emails = data.externalEmail.split(',').map(e => e.trim()).filter(Boolean);
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emails.length > 0 && emails.every(email => emailRegex.test(email));
    }
    if (data.recipientType === 'mixed') {
      // Need at least one contact OR one valid email
      const hasContacts = data.contactIds && data.contactIds.length > 0;
      const hasEmails = data.externalEmail && data.externalEmail.split(',').map(e => e.trim()).filter(Boolean).length > 0;
      return hasContacts || hasEmails;
    }
    return false;
  },
  { message: 'At least one valid recipient required', path: ['externalEmail'] }
);

type FormData = z.infer<typeof formSchema>;

export function ComposeEmailModal({ isOpen, onClose, defaultRecipient, defaultEmailList, replyContext }: ComposeEmailModalProps) {
  const [contactSearch, setContactSearch] = useState('');
  const [showContactDropdown, setShowContactDropdown] = useState(false);
  const [showListDropdown, setShowListDropdown] = useState(false);
  const [selectedListIds, setSelectedListIds] = useState<string[]>([]);
  const [sendMethod, setSendMethod] = useState<'gmail' | 'portal'>('gmail');

  const { data: gmailStatus } = useGmailStatus();
  const sendGmail = useSendGmail();
  const sendPortalMessage = useSendMessage();
  const { data: templates } = useEmailTemplates('email', true);
  const { data: contactsData } = useContacts({ page: 1, limit: 100 });
  const { data: emailLists = [] } = useEmailLists();
  const contacts = contactsData?.contacts || [];
  // Get user's email signature from their Gmail connection
  const emailSignature = gmailStatus?.emailSignature || '';

  // Determine initial values based on reply context or default recipient
  const initialExternalEmail = replyContext?.to || defaultRecipient?.email;
  const initialSubject = replyContext?.subject || '';

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      recipientType: 'mixed', // Always use mixed mode for flexibility
      contactIds: defaultRecipient?.contactId ? [defaultRecipient.contactId] : [],
      externalEmail: initialExternalEmail,
      subject: initialSubject,
      body: '',
    },
  });

  // Reset form when reply context changes
  useEffect(() => {
    if (replyContext) {
      setValue('recipientType', 'external');
      setValue('externalEmail', replyContext.to);
      setValue('subject', replyContext.subject.startsWith('Re:') ? replyContext.subject : `Re: ${replyContext.subject}`);
    }
  }, [replyContext, setValue]);

  // Handle default recipient when modal opens
  useEffect(() => {
    if (defaultRecipient?.email && !replyContext) {
      setValue('recipientType', 'external');
      setValue('externalEmail', defaultRecipient.email);
    }
  }, [defaultRecipient, replyContext, setValue]);

  // Handle default email list when modal opens
  useEffect(() => {
    if (defaultEmailList && isOpen) {
      setSelectedListIds([defaultEmailList._id]);
    }
  }, [defaultEmailList, isOpen]);

  const recipientType = watch('recipientType');
  const selectedContactIds = watch('contactIds') || [];
  const selectedTemplateId = watch('templateId');
  const watchedSubject = watch('subject');
  const watchedBody = watch('body');
  const watchedExternalEmail = watch('externalEmail');

  // Load draft from localStorage when modal opens (only for new emails, not replies)
  useEffect(() => {
    if (isOpen && !replyContext && !defaultRecipient) {
      try {
        const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
        if (savedDraft) {
          const draft = JSON.parse(savedDraft);
          if (draft.subject) setValue('subject', draft.subject);
          if (draft.body) setValue('body', draft.body);
          if (draft.externalEmail) setValue('externalEmail', draft.externalEmail);
          if (draft.contactIds?.length) setValue('contactIds', draft.contactIds);
        }
      } catch {
        // Ignore parse errors
      }
    }
  }, [isOpen, replyContext, defaultRecipient, setValue]);

  // Save draft to localStorage as user types (debounced)
  const saveDraft = useCallback(() => {
    // Don't save drafts for replies
    if (replyContext) return;

    const draft = {
      subject: watchedSubject,
      body: watchedBody,
      externalEmail: watchedExternalEmail,
      contactIds: selectedContactIds,
    };

    // Only save if there's actual content
    if (draft.subject || draft.body || draft.externalEmail || draft.contactIds?.length) {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    }
  }, [watchedSubject, watchedBody, watchedExternalEmail, selectedContactIds, replyContext]);

  // Auto-save draft every 2 seconds when content changes
  useEffect(() => {
    if (!isOpen) return;
    const timeout = setTimeout(saveDraft, 2000);
    return () => clearTimeout(timeout);
  }, [isOpen, saveDraft]);

  // Clear draft when email is successfully sent
  const clearDraft = useCallback(() => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  }, []);

  // Filter contacts with email
  const emailContacts = contacts.filter((c) => c.attributes.email);
  const filteredContacts = emailContacts.filter((c) => {
    if (!contactSearch) return true;
    const name = `${c.attributes.firstName || ''} ${c.attributes.lastName || ''}`.toLowerCase();
    const email = (c.attributes.email || '').toLowerCase();
    return name.includes(contactSearch.toLowerCase()) || email.includes(contactSearch.toLowerCase());
  });

  // Get selected contacts display
  const selectedContacts = contacts.filter((c) => selectedContactIds.includes(c._id));
  const selectedContactsDisplay = selectedContacts.length > 0
    ? selectedContacts.map(c => `${c.attributes.firstName || ''} ${c.attributes.lastName || ''}`.trim()).join(', ')
    : '';

  // Get selected email lists
  const selectedLists = emailLists.filter((list) => selectedListIds.includes(list._id));

  // Apply template
  useEffect(() => {
    if (selectedTemplateId && templates) {
      const template = templates.find((t) => t._id === selectedTemplateId);
      if (template) {
        setValue('subject', template.subject || '');
        setValue('body', template.body);
      }
    }
  }, [selectedTemplateId, templates, setValue]);

  const onSubmit = async (data: FormData) => {
    try {
      // Collect all recipient emails
      const allEmails: string[] = [];
      const contactIdForSingle: string | undefined = undefined;

      // Add emails from selected contacts
      if (data.contactIds && data.contactIds.length > 0) {
        for (const cId of data.contactIds) {
          const contact = contacts.find(c => c._id === cId);
          if (contact?.attributes.email) {
            allEmails.push(contact.attributes.email);
          }
        }
      }

      // Add emails from selected email lists
      for (const list of selectedLists) {
        for (const member of list.members || []) {
          if (member.type === 'contact' && member.contact?.attributes?.email) {
            allEmails.push(member.contact.attributes.email);
          } else if (member.type === 'external' && member.email) {
            allEmails.push(member.email);
          }
        }
      }

      // Add external emails
      if (data.externalEmail) {
        const externalEmails = data.externalEmail.split(',').map(e => e.trim()).filter(Boolean);
        allEmails.push(...externalEmails);
      }

      // Remove duplicates
      const uniqueEmails = [...new Set(allEmails)];

      if (uniqueEmails.length === 0) {
        toast.error('No recipient email specified');
        return;
      }

      // Send via Portal (in_app message) - only for single contact
      if (sendMethod === 'portal' && data.contactIds && data.contactIds.length === 1) {
        await sendPortalMessage.mutateAsync({
          channel: 'in_app',
          recipientType: 'contact',
          contactId: data.contactIds[0],
          subject: data.subject,
          body: data.body,
        });
        toast.success('Message sent to client portal');
        clearDraft();
        reset();
        onClose();
        return;
      }

      // Convert plain text to HTML (preserve line breaks)
      let htmlBody = data.body
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');

      // Append email signature if configured
      if (emailSignature) {
        htmlBody += '<br><br>--<br>' + emailSignature;
      }

      // Join all emails for the To field
      const toEmail = uniqueEmails.join(', ');

      // Send via Gmail
      await sendGmail.mutateAsync({
        to: toEmail,
        subject: data.subject,
        body: htmlBody,
        threadId: replyContext?.threadId,
        contactId: data.contactIds?.length === 1 ? data.contactIds[0] : replyContext?.contactId,
      });

      toast.success(`Email sent to ${uniqueEmails.length} recipient${uniqueEmails.length > 1 ? 's' : ''}`);
      clearDraft();
      reset();
      setSelectedListIds([]);
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to send email');
    }
  };

  const handleClose = () => {
    reset();
    setSelectedListIds([]);
    onClose();
  };

  const modalTitle = replyContext ? 'Reply to Email' : 'New Message';

  // If Gmail not connected, default to portal send method
  useEffect(() => {
    if (!gmailStatus?.connected && !replyContext) {
      setSendMethod('portal');
    }
  }, [gmailStatus?.connected, replyContext]);

  // Show warning if Gmail not connected and trying to reply (which requires email)
  if (!gmailStatus?.connected && replyContext) {
    return (
      <Modal isOpen={isOpen} onClose={handleClose} title={modalTitle} size="md">
        <div className="text-center py-8">
          <div className="w-16 h-16 mx-auto rounded-xl flex items-center justify-center mb-4">
            <img src="/gmail-icon.png" alt="Gmail" className="h-12 w-12 rounded-lg" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-2">Gmail Not Connected</h3>
          <p className="text-sm text-muted-foreground mb-6">
            You need to connect your Gmail account to reply to emails.
          </p>
          <div className="flex justify-center gap-3">
            <Button variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              onClick={() => window.location.href = '/emails?tab=settings'}
              className="bg-white text-black hover:bg-white/90"
            >
              Connect Gmail
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={modalTitle} size="lg">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Reply Context Info */}
        {replyContext && (
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-sm">
            <p className="text-blue-400">
              <strong>Replying to:</strong> {replyContext.to}
            </p>
          </div>
        )}

        {/* Send Method Selection - only show for contacts, not for replies */}
        {!replyContext && recipientType === 'contact' && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => gmailStatus?.connected && setSendMethod('gmail')}
              disabled={!gmailStatus?.connected}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors',
                sendMethod === 'gmail' && gmailStatus?.connected
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : !gmailStatus?.connected
                  ? 'bg-background border-border text-muted-foreground cursor-not-allowed opacity-50'
                  : 'bg-background border-border text-muted-foreground hover:border-zinc-600'
              )}
            >
              <img src="/gmail-icon.png" alt="Gmail" className={cn('h-4 w-4 rounded', !gmailStatus?.connected && 'opacity-50')} />
              {gmailStatus?.connected ? 'Send via Gmail' : 'Gmail not connected'}
            </button>
            <button
              type="button"
              onClick={() => setSendMethod('portal')}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors',
                sendMethod === 'portal'
                  ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                  : 'bg-background border-border text-muted-foreground hover:border-zinc-600'
              )}
            >
              <Browser className="h-4 w-4" />
              Send to Portal
            </button>
          </div>
        )}

        {/* Sending info */}
        {(sendMethod === 'gmail' || recipientType === 'external') && gmailStatus?.connected && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 text-sm flex items-center gap-3">
            <img src="/gmail-icon.png" alt="Gmail" className="h-5 w-5 rounded" />
            <div>
              <p className="text-emerald-400">
                <strong>Sending from:</strong> {gmailStatus?.email}
              </p>
              <p className="text-emerald-500/70 text-xs mt-0.5">
                Replies will go directly to your Gmail inbox
              </p>
            </div>
          </div>
        )}

        {sendMethod === 'portal' && recipientType === 'contact' && (
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-sm flex items-center gap-3">
            <Browser className="h-5 w-5 text-blue-400" />
            <div>
              <p className="text-blue-400">
                <strong>Sending to:</strong> Client Portal
              </p>
              <p className="text-blue-500/70 text-xs mt-0.5">
                Message will appear in the contact's portal Messages section
              </p>
            </div>
          </div>
        )}

        {/* Recipients - show combined selector when not replying */}
        {!replyContext && (
          <div className="space-y-3">
            {/* Selected contacts chips */}
            {selectedContacts.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedContacts.map((contact) => (
                  <div
                    key={contact._id}
                    className="flex items-center gap-1 px-2 py-1 bg-blue-500/10 border border-blue-500/20 rounded-full text-xs text-blue-400"
                  >
                    <span>{contact.attributes.firstName} {contact.attributes.lastName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const newIds = selectedContactIds.filter(id => id !== contact._id);
                        setValue('contactIds', newIds);
                      }}
                      className="hover:text-blue-200"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Contact search/add */}
            <div className="relative">
              <label className="block text-sm font-medium text-foreground mb-1">
                <User className="h-4 w-4 inline mr-1" />
                Add Contacts
              </label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowContactDropdown(!showContactDropdown)}
                  className="w-full flex items-center justify-between px-3 py-2 border border-border rounded-lg text-left text-sm bg-background focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                >
                  <span className="text-muted-foreground">
                    {selectedContacts.length > 0 ? `${selectedContacts.length} contact(s) selected` : 'Select contacts...'}
                  </span>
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
                          placeholder="Search contacts..."
                          className="w-full pl-8 pr-3 py-1.5 text-sm text-foreground bg-background border border-border rounded focus:outline-none focus:ring-1 focus:ring-blue-500/50 placeholder:text-muted-foreground"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {filteredContacts.length === 0 ? (
                        <div className="p-3 text-sm text-muted-foreground text-center">
                          No contacts with email found
                        </div>
                      ) : (
                        filteredContacts.map((contact) => {
                          const isSelected = selectedContactIds.includes(contact._id);
                          return (
                            <button
                              key={contact._id}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setValue('contactIds', selectedContactIds.filter(id => id !== contact._id));
                                } else {
                                  setValue('contactIds', [...selectedContactIds, contact._id]);
                                }
                              }}
                              className={cn(
                                'w-full flex items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent',
                                isSelected && 'bg-blue-500/10'
                              )}
                            >
                              <div className={cn(
                                'w-5 h-5 rounded border flex items-center justify-center',
                                isSelected ? 'bg-blue-500 border-blue-500' : 'border-zinc-600'
                              )}>
                                {isSelected && <span className="text-foreground text-xs">✓</span>}
                              </div>
                              <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 text-xs font-medium">
                                {(contact.attributes.firstName?.[0] || contact.attributes.email?.[0] || '?').toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-foreground truncate">
                                  {contact.attributes.firstName} {contact.attributes.lastName}
                                </p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {contact.attributes.email}
                                </p>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                    <div className="p-2 border-t border-border">
                      <button
                        type="button"
                        onClick={() => setShowContactDropdown(false)}
                        className="w-full py-1.5 text-xs text-blue-400 hover:text-blue-300"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Email Lists selector */}
            {emailLists.length > 0 && (
              <div className="relative">
                <label className="block text-sm font-medium text-foreground mb-1">
                  <UsersThree className="h-4 w-4 inline mr-1" />
                  Add Email Lists
                </label>

                {/* Selected lists chips */}
                {selectedLists.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {selectedLists.map((list) => (
                      <div
                        key={list._id}
                        className="flex items-center gap-1 px-2 py-1 bg-purple-500/10 border border-purple-500/20 rounded-full text-xs text-purple-400"
                      >
                        <span>{list.name}</span>
                        <span className="text-purple-400/60">({list.memberCount})</span>
                        <button
                          type="button"
                          onClick={() => setSelectedListIds(selectedListIds.filter(id => id !== list._id))}
                          className="hover:text-purple-200"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowListDropdown(!showListDropdown)}
                    className="w-full flex items-center justify-between px-3 py-2 border border-border rounded-lg text-left text-sm bg-background focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  >
                    <span className="text-muted-foreground">
                      {selectedLists.length > 0 ? `${selectedLists.length} list(s) selected` : 'Select email lists...'}
                    </span>
                    <CaretDown className="h-4 w-4 text-muted-foreground" />
                  </button>

                  {showListDropdown && (
                    <div className="absolute z-10 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-64 overflow-hidden">
                      <div className="max-h-48 overflow-y-auto">
                        {emailLists.map((list) => {
                          const isSelected = selectedListIds.includes(list._id);
                          return (
                            <button
                              key={list._id}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setSelectedListIds(selectedListIds.filter(id => id !== list._id));
                                } else {
                                  setSelectedListIds([...selectedListIds, list._id]);
                                }
                              }}
                              className={cn(
                                'w-full flex items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent',
                                isSelected && 'bg-purple-500/10'
                              )}
                            >
                              <div className={cn(
                                'w-5 h-5 rounded border flex items-center justify-center',
                                isSelected ? 'bg-purple-500 border-purple-500' : 'border-zinc-600'
                              )}>
                                {isSelected && <span className="text-foreground text-xs">✓</span>}
                              </div>
                              <div
                                className="w-8 h-8 rounded-lg flex items-center justify-center"
                                style={{ backgroundColor: `${list.color || '#8b5cf6'}20` }}
                              >
                                <UsersThree className="h-4 w-4" style={{ color: list.color || '#8b5cf6' }} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-foreground truncate">{list.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {list.memberCount} {list.memberCount === 1 ? 'member' : 'members'}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <div className="p-2 border-t border-border">
                        <button
                          type="button"
                          onClick={() => setShowListDropdown(false)}
                          className="w-full py-1.5 text-xs text-purple-400 hover:text-purple-300"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* External Emails */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                <Envelope className="h-4 w-4 inline mr-1" />
                External Email(s)
              </label>
              <Input
                {...register('externalEmail')}
                placeholder="email@example.com, another@example.com"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Separate multiple emails with commas
              </p>
            </div>

            {errors.externalEmail && (
              <p className="text-sm text-red-400">{errors.externalEmail.message}</p>
            )}
          </div>
        )}

        {/* Template Selector */}
        {templates && templates.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Use Template (optional)
            </label>
            <select
              {...register('templateId')}
              className="w-full px-3 py-2 border border-border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            >
              <option value="">No template</option>
              {templates.map((template) => (
                <option key={template._id} value={template._id}>
                  {template.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Subject */}
        <Input
          label="Subject"
          {...register('subject')}
          placeholder="Enter email subject"
          error={errors.subject?.message}
        />

        {/* Body */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Message
          </label>
          <textarea
            {...register('body')}
            rows={8}
            placeholder="Write your message here..."
            className={cn(
              'w-full px-3 py-2 border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-blue-500/50 resize-none placeholder:text-muted-foreground',
              errors.body ? 'border-red-500/50' : 'border-border'
            )}
          />
          {errors.body && (
            <p className="mt-1 text-sm text-red-400">{errors.body.message}</p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            Supports HTML formatting
          </p>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={isSubmitting || sendGmail.isPending || sendPortalMessage.isPending}
            leftIcon={sendMethod === 'portal' && recipientType === 'contact' ? <Browser className="h-4 w-4" /> : <PaperPlaneTilt className="h-4 w-4" />}
            className={sendMethod === 'portal' && recipientType === 'contact' ? 'bg-blue-600 text-foreground hover:bg-blue-500' : 'bg-white text-black hover:bg-white/90'}
          >
            {sendMethod === 'portal' && recipientType === 'contact' ? 'Send to Portal' : 'Send Email'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
