import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  useFormSchema,
  useCreateFormSchema,
  useUpdateFormSchema,
  type FormField,
  type FormFieldType,
  type FormCategory,
  type CreateFormSchemaInput,
} from '../../services/forms.api';
import { useWorkflowTemplates } from '../../services/workflows.api';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { toast } from '../../stores/notificationStore';
import { cn } from '../../lib/utils';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Calendar,
  CheckSquare,
  Circle,
  Copy,
  Envelope,
  Eye,
  Hash,
  List,
  PenNib,
  Phone,
  Plus,
  TextAlignLeft,
  TextT,
  Trash,
  Upload,
} from '@phosphor-icons/react';

const fieldTypes: { type: FormFieldType; label: string; icon: React.ElementType }[] = [
  { type: 'text', label: 'Short answer', icon: TextT },
  { type: 'textarea', label: 'Paragraph', icon: TextAlignLeft },
  { type: 'radio', label: 'Multiple choice', icon: Circle },
  { type: 'checkbox', label: 'Checkboxes', icon: CheckSquare },
  { type: 'select', label: 'Dropdown', icon: List },
  { type: 'date', label: 'Date', icon: Calendar },
  { type: 'datetime', label: 'Date & Time', icon: Calendar },
  { type: 'number', label: 'Number', icon: Hash },
  { type: 'email', label: 'Email', icon: Envelope },
  { type: 'phone', label: 'Phone', icon: Phone },
  { type: 'file', label: 'File upload', icon: Upload },
  { type: 'signature', label: 'Signature', icon: PenNib },
];

// Categories removed - users create their own form types via the category field

interface FormFieldEditorState extends Omit<FormField, 'sortOrder'> {
  id: string;
}

export default function FormBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = !!id && id !== 'new';

  const { data: existingForm, isLoading } = useFormSchema(id || '');
  const { data: workflows } = useWorkflowTemplates();
  const createFormMutation = useCreateFormSchema();
  const updateFormMutation = useUpdateFormSchema();

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<FormCategory>('custom');
  const [fields, setFields] = useState<FormFieldEditorState[]>([]);
  const [submitButtonText, setSubmitButtonText] = useState('Submit');
  const [successMessage, setSuccessMessage] = useState('Thank you for your submission!');
  const [redirectUrl, setRedirectUrl] = useState('');
  const [allowMultipleSubmissions, setAllowMultipleSubmissions] = useState(true);
  const [requiresAuthentication, setRequiresAuthentication] = useState(false);
  const [createContactOnSubmit, setCreateContactOnSubmit] = useState(false);
  const [triggerWorkflowTemplateId, setTriggerWorkflowTemplateId] = useState('');

  // Notification settings
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [notifyOnSubmission, setNotifyOnSubmission] = useState(true);
  const [notifyFormOwner, setNotifyFormOwner] = useState(true);
  const [notifyOrgAdmins, setNotifyOrgAdmins] = useState(false);
  const [includeSubmissionData, setIncludeSubmissionData] = useState(true);
  const [recipientEmails, setRecipientEmails] = useState('');
  const [customSubject, setCustomSubject] = useState('');
  const [customMessage, setCustomMessage] = useState('');

  // UI state
  const [activeTab, setActiveTab] = useState<'questions' | 'responses' | 'settings'>('questions');
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);

  // Load existing form data
  useEffect(() => {
    if (existingForm) {
      setName(existingForm.name);
      setDescription(existingForm.description || '');
      setCategory(existingForm.category);
      setFields(
        [...existingForm.fields]
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
          .map((f, i) => ({
            ...f,
            id: `field-${i}`,
          }))
      );
      setSubmitButtonText(existingForm.submitButtonText);
      setSuccessMessage(existingForm.successMessage);
      setRedirectUrl(existingForm.redirectUrl || '');
      setAllowMultipleSubmissions(existingForm.allowMultipleSubmissions);
      setRequiresAuthentication(existingForm.requiresAuthentication);
      setCreateContactOnSubmit(existingForm.createContactOnSubmit);
      setTriggerWorkflowTemplateId(existingForm.triggerWorkflowTemplateId || '');
      // Notification settings
      if (existingForm.notificationSettings) {
        setNotificationsEnabled(existingForm.notificationSettings.enabled ?? true);
        setNotifyOnSubmission(existingForm.notificationSettings.notifyOnSubmission ?? true);
        setNotifyFormOwner(existingForm.notificationSettings.notifyFormOwner ?? true);
        setNotifyOrgAdmins(existingForm.notificationSettings.notifyOrgAdmins ?? false);
        setIncludeSubmissionData(existingForm.notificationSettings.includeSubmissionData ?? true);
        setRecipientEmails(existingForm.notificationSettings.recipientEmails?.join(', ') || '');
        setCustomSubject(existingForm.notificationSettings.customSubject || '');
        setCustomMessage(existingForm.notificationSettings.customMessage || '');
      }
    }
  }, [existingForm]);

  const addField = (type: FormFieldType, afterFieldId?: string) => {
    const newField: FormFieldEditorState = {
      id: `field-${Date.now()}`,
      key: `field_${fields.length + 1}`,
      label: 'Question',
      type,
      required: false,
      options: type === 'select' || type === 'multiselect' || type === 'radio' || type === 'checkbox'
        ? [{ value: 'option1', label: 'Option 1' }]
        : undefined,
    };

    if (afterFieldId) {
      const index = fields.findIndex(f => f.id === afterFieldId);
      const newFields = [...fields];
      newFields.splice(index + 1, 0, newField);
      setFields(newFields);
    } else {
      setFields([...fields, newField]);
    }
    setSelectedFieldId(newField.id);
  };

  const duplicateField = (fieldId: string) => {
    const field = fields.find(f => f.id === fieldId);
    if (!field) return;

    const newField: FormFieldEditorState = {
      ...field,
      id: `field-${Date.now()}`,
      key: `${field.key}_copy`,
      label: `${field.label} (copy)`,
    };

    const index = fields.findIndex(f => f.id === fieldId);
    const newFields = [...fields];
    newFields.splice(index + 1, 0, newField);
    setFields(newFields);
    setSelectedFieldId(newField.id);
  };

  const updateField = (fieldId: string, updates: Partial<FormFieldEditorState>) => {
    setFields(fields.map((f) => (f.id === fieldId ? { ...f, ...updates } : f)));
  };

  const removeField = (fieldId: string) => {
    setFields(fields.filter((f) => f.id !== fieldId));
    if (selectedFieldId === fieldId) setSelectedFieldId(null);
  };

  const moveFieldUp = (fieldId: string) => {
    const index = fields.findIndex((f) => f.id === fieldId);
    if (index <= 0) return;
    const newFields = [...fields];
    [newFields[index - 1], newFields[index]] = [newFields[index], newFields[index - 1]];
    setFields(newFields);
  };

  const moveFieldDown = (fieldId: string) => {
    const index = fields.findIndex((f) => f.id === fieldId);
    if (index < 0 || index >= fields.length - 1) return;
    const newFields = [...fields];
    [newFields[index], newFields[index + 1]] = [newFields[index + 1], newFields[index]];
    setFields(newFields);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Form name is required');
      return;
    }
    if (fields.length === 0) {
      toast.error('Add at least one field');
      return;
    }

    // Parse recipient emails
    const emailList = recipientEmails
      .split(/[,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e && e.includes('@'));

    const formData: CreateFormSchemaInput = {
      name: name.trim(),
      description: description.trim() || undefined,
      category,
      fields: fields.map(({ id, ...f }, index) => ({ ...f, sortOrder: index })),
      submitButtonText,
      successMessage,
      redirectUrl: redirectUrl || undefined,
      allowMultipleSubmissions,
      requiresAuthentication,
      createContactOnSubmit,
      triggerWorkflowTemplateId: triggerWorkflowTemplateId || undefined,
      notificationSettings: {
        enabled: notificationsEnabled,
        notifyOnSubmission,
        recipientEmails: emailList,
        notifyFormOwner,
        notifyOrgAdmins,
        includeSubmissionData,
        customSubject: customSubject || undefined,
        customMessage: customMessage || undefined,
      },
    };

    try {
      if (isEditing) {
        await updateFormMutation.mutateAsync({ id, ...formData });
        toast.success('Form updated successfully');
      } else {
        const newForm = await createFormMutation.mutateAsync(formData);
        toast.success('Form created successfully');
        navigate(`/forms/${newForm._id}/edit`);
      }
    } catch {
      toast.error(isEditing ? 'Failed to update form' : 'Failed to create form');
    }
  };

  if (isEditing && isLoading) {
    return <PageLoader />;
  }

  return (
    <div className="h-full min-h-0 flex flex-col bg-background">
      {/* Top Header Bar */}
      <header className="flex-shrink-0 bg-card border-b border-border">
        <div className="flex items-center justify-between px-4 py-2">
          <div className="flex items-center gap-3">
            <Link
              to="/forms"
              className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Untitled form"
              className="text-lg font-medium text-foreground bg-transparent border-none focus:ring-0 px-0 placeholder:text-muted-foreground"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (existingForm) {
                  window.open(`/forms/public/${existingForm.organizationId}/${id}`, '_blank');
                }
              }}
              leftIcon={<Eye className="h-4 w-4" />}
              disabled={!isEditing || !existingForm}
              className="border-border text-foreground hover:bg-muted"
            >
              Preview
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              isLoading={createFormMutation.isPending || updateFormMutation.isPending}
              className="bg-white text-black hover:bg-zinc-200"
            >
              Save
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center justify-center gap-8 px-4">
          <button
            onClick={() => setActiveTab('questions')}
            className={cn(
              'py-3 text-sm font-medium border-b-2 transition-colors',
              activeTab === 'questions'
                ? 'text-foreground border-white'
                : 'text-muted-foreground border-transparent hover:text-foreground'
            )}
          >
            Questions
          </button>
          <button
            onClick={() => {
              if (!isEditing) {
                toast.error('Save your form first to view responses');
                return;
              }
              navigate(`/forms/${id}/submissions`);
            }}
            className={cn(
              'py-3 text-sm font-medium border-b-2 border-transparent transition-colors',
              isEditing ? 'text-muted-foreground hover:text-foreground' : 'text-zinc-700 cursor-not-allowed'
            )}
          >
            Responses
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={cn(
              'py-3 text-sm font-medium border-b-2 transition-colors',
              activeTab === 'settings'
                ? 'text-foreground border-white'
                : 'text-muted-foreground border-transparent hover:text-foreground'
            )}
          >
            Settings
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {activeTab === 'questions' && (
          <div className="max-w-2xl mx-auto py-6 px-4">
            {/* Form Header Card */}
            <div
              className={cn(
                'bg-card rounded-lg border-t-4 border-t-emerald-500 mb-4 cursor-pointer transition-all',
                selectedFieldId === null ? 'ring-2 ring-white/20' : 'border border-border'
              )}
              onClick={() => setSelectedFieldId(null)}
            >
              <div className="p-6">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Untitled form"
                  className="w-full text-2xl font-medium text-foreground bg-transparent border-0 border-b border-transparent hover:border-border focus:border-zinc-500 focus:ring-0 px-0 pb-2 placeholder:text-muted-foreground"
                />
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Form description"
                  className="w-full text-sm text-muted-foreground bg-transparent border-0 border-b border-transparent hover:border-border focus:border-zinc-500 focus:ring-0 px-0 mt-2 placeholder:text-muted-foreground"
                />
              </div>
            </div>

            {/* Question Cards */}
            {fields.map((field, index) => (
              <QuestionCard
                key={field.id}
                field={field}
                index={index}
                totalFields={fields.length}
                isSelected={selectedFieldId === field.id}
                onSelect={() => setSelectedFieldId(field.id)}
                onUpdate={(updates) => updateField(field.id, updates)}
                onRemove={() => removeField(field.id)}
                onDuplicate={() => duplicateField(field.id)}
                onMoveUp={() => moveFieldUp(field.id)}
                onMoveDown={() => moveFieldDown(field.id)}
                onAddField={(type) => addField(type, field.id)}
              />
            ))}

            {/* Add Question Button (when no fields) */}
            {fields.length === 0 && (
              <div
                className="bg-card rounded-lg border border-dashed border-border p-8 text-center cursor-pointer hover:border-zinc-600 transition-colors"
                onClick={() => addField('radio')}
              >
                <Plus className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-muted-foreground">Click to add your first question</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto py-6 px-4">
            <div className="bg-card rounded-lg border border-border divide-y divide-zinc-800">
              <div className="p-6">
                <h3 className="text-lg font-medium text-foreground mb-4">Form Settings</h3>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Form Type
                    </label>
                    <input
                      type="text"
                      value={category === 'custom' ? '' : category}
                      onChange={(e) => setCategory((e.target.value.toLowerCase().replace(/\s+/g, '_') || 'custom') as FormCategory)}
                      placeholder="e.g., intake, survey, feedback, application..."
                      className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:border-zinc-500 focus:ring-0 placeholder:text-muted-foreground"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Enter a custom type to organize your forms (e.g., "intake", "feedback", "application")
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Submit Button Text
                    </label>
                    <input
                      type="text"
                      value={submitButtonText}
                      onChange={(e) => setSubmitButtonText(e.target.value)}
                      className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:border-zinc-500 focus:ring-0"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Success Message
                    </label>
                    <textarea
                      value={successMessage}
                      onChange={(e) => setSuccessMessage(e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:border-zinc-500 focus:ring-0"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Redirect URL (optional)
                    </label>
                    <input
                      type="text"
                      value={redirectUrl}
                      onChange={(e) => setRedirectUrl(e.target.value)}
                      placeholder="https://example.com/thank-you"
                      className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:border-zinc-500 focus:ring-0"
                    />
                  </div>
                </div>
              </div>

              <div className="p-6">
                <h4 className="text-sm font-medium text-foreground mb-4">Options</h4>
                <div className="space-y-3">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-sm text-foreground">Allow multiple submissions</span>
                    <ToggleSwitch
                      checked={allowMultipleSubmissions}
                      onChange={setAllowMultipleSubmissions}
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-sm text-foreground">Require authentication</span>
                    <ToggleSwitch
                      checked={requiresAuthentication}
                      onChange={setRequiresAuthentication}
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-sm text-foreground">Create contact on submission</span>
                    <ToggleSwitch
                      checked={createContactOnSubmit}
                      onChange={setCreateContactOnSubmit}
                    />
                  </label>
                </div>
              </div>

              <div className="p-6">
                <h4 className="text-sm font-medium text-foreground mb-4">Automation</h4>
                <div>
                  <label className="block text-sm text-muted-foreground mb-2">
                    Trigger workflow on submission
                  </label>
                  <select
                    value={triggerWorkflowTemplateId}
                    onChange={(e) => setTriggerWorkflowTemplateId(e.target.value)}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:border-zinc-500 focus:ring-0"
                  >
                    <option value="">None</option>
                    {workflows?.templates?.map((w) => (
                      <option key={w._id} value={w._id}>{w.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-medium text-foreground">Email Notifications</h4>
                  <ToggleSwitch
                    checked={notificationsEnabled}
                    onChange={setNotificationsEnabled}
                  />
                </div>

                {notificationsEnabled && (
                  <div className="space-y-4">
                    <div className="space-y-3">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-sm text-foreground">Notify on submission</span>
                        <ToggleSwitch
                          checked={notifyOnSubmission}
                          onChange={setNotifyOnSubmission}
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-sm text-foreground">Notify form owner (you)</span>
                        <ToggleSwitch
                          checked={notifyFormOwner}
                          onChange={setNotifyFormOwner}
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-sm text-foreground">Notify organization admins</span>
                        <ToggleSwitch
                          checked={notifyOrgAdmins}
                          onChange={setNotifyOrgAdmins}
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-sm text-foreground">Include submission data in email</span>
                        <ToggleSwitch
                          checked={includeSubmissionData}
                          onChange={setIncludeSubmissionData}
                        />
                      </label>
                    </div>

                    <div>
                      <label className="block text-sm text-muted-foreground mb-2">
                        Additional recipient emails (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={recipientEmails}
                        onChange={(e) => setRecipientEmails(e.target.value)}
                        placeholder="team@example.com, manager@example.com"
                        className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:border-zinc-500 focus:ring-0"
                      />
                    </div>

                    <div>
                      <label className="block text-sm text-muted-foreground mb-2">
                        Custom email subject (optional)
                      </label>
                      <input
                        type="text"
                        value={customSubject}
                        onChange={(e) => setCustomSubject(e.target.value)}
                        placeholder="New submission: {{formName}}"
                        className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:border-zinc-500 focus:ring-0"
                      />
                      <p className="text-xs text-muted-foreground mt-1">Use {'{{formName}}'} to include the form name</p>
                    </div>

                    <div>
                      <label className="block text-sm text-muted-foreground mb-2">
                        Custom email message (optional)
                      </label>
                      <textarea
                        value={customMessage}
                        onChange={(e) => setCustomMessage(e.target.value)}
                        placeholder="A new form submission has been received..."
                        rows={2}
                        className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:border-zinc-500 focus:ring-0"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Floating Action Toolbar */}
      {activeTab === 'questions' && (
        <FloatingToolbar onAddField={addField} />
      )}
    </div>
  );
}

// Floating Toolbar Component - just the + button
interface FloatingToolbarProps {
  onAddField: (type: FormFieldType) => void;
}

function FloatingToolbar({ onAddField }: FloatingToolbarProps) {
  const [showTypeMenu, setShowTypeMenu] = useState(false);

  return (
    <div className="fixed right-8 top-1/2 -translate-y-1/2 z-10">
      <div className="bg-card rounded-lg border border-border shadow-xl relative">
        <div className="flex flex-col p-1.5 gap-1">
          <button
            onClick={() => setShowTypeMenu(!showTypeMenu)}
            className="p-2.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
            title="Add question"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        {/* Type Selection Popup - positioned to avoid cutoff */}
        {showTypeMenu && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowTypeMenu(false)} />
            <div className="absolute right-full bottom-0 mr-2 bg-card rounded-lg border border-border shadow-xl p-2 w-48 z-50 max-h-[80vh] overflow-y-auto">
              <div className="text-xs font-medium text-muted-foreground px-2 py-1 mb-1">Question Type</div>
              {fieldTypes.map((ft) => (
                <button
                  key={ft.type}
                  onClick={() => {
                    onAddField(ft.type);
                    setShowTypeMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 text-sm text-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
                >
                  <ft.icon className="h-4 w-4 text-muted-foreground" />
                  {ft.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Question Card Component
interface QuestionCardProps {
  field: FormFieldEditorState;
  index: number;
  totalFields: number;
  isSelected: boolean;
  onSelect: () => void;
  onUpdate: (updates: Partial<FormFieldEditorState>) => void;
  onRemove: () => void;
  onDuplicate: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onAddField: (type: FormFieldType) => void;
}

function QuestionCard({
  field,
  index,
  totalFields,
  isSelected,
  onSelect,
  onUpdate,
  onRemove,
  onDuplicate,
  onMoveUp,
  onMoveDown,
}: QuestionCardProps) {
  const hasOptions = ['select', 'multiselect', 'radio', 'checkbox'].includes(field.type);
  const fieldType = fieldTypes.find(t => t.type === field.type);

  return (
    <div
      className={cn(
        'bg-card rounded-lg mb-4 transition-all',
        isSelected ? 'ring-2 ring-white/20 border border-transparent' : 'border border-border hover:border-border'
      )}
      onClick={onSelect}
    >
      <div className="p-6">
        <div className="flex items-start gap-4">
          <div className="flex-1">
            {/* Question Input */}
            <input
              type="text"
              value={field.label}
              onChange={(e) => onUpdate({ label: e.target.value })}
              placeholder="Question"
              className="w-full text-base text-foreground bg-transparent border-0 border-b border-transparent hover:border-border focus:border-zinc-500 focus:ring-0 px-0 pb-2 placeholder:text-muted-foreground"
            />

            {/* Field Type Specific UI */}
            <div className="mt-4">
              {field.type === 'text' && (
                <div className="text-sm text-muted-foreground border-b border-border border-dotted pb-2">
                  Short answer text
                </div>
              )}

              {field.type === 'textarea' && (
                <div className="text-sm text-muted-foreground border-b border-border border-dotted pb-2">
                  Long answer text
                </div>
              )}

              {(field.type === 'radio' || field.type === 'checkbox') && (
                <div className="space-y-2">
                  {field.options?.map((option, i) => (
                    <div key={i} className="flex items-center gap-3 group">
                      {field.type === 'radio' ? (
                        <Circle className="h-5 w-5 text-muted-foreground" />
                      ) : (
                        <CheckSquare className="h-5 w-5 text-muted-foreground" />
                      )}
                      <input
                        type="text"
                        value={option.label}
                        onChange={(e) => {
                          const newOptions = [...(field.options || [])];
                          newOptions[i] = {
                            value: e.target.value.toLowerCase().replace(/\s+/g, '_'),
                            label: e.target.value,
                          };
                          onUpdate({ options: newOptions });
                        }}
                        placeholder={`Option ${i + 1}`}
                        className="flex-1 text-sm text-foreground bg-transparent border-0 border-b border-transparent hover:border-border focus:border-zinc-500 focus:ring-0 px-0 placeholder:text-muted-foreground"
                      />
                      {isSelected && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const newOptions = field.options?.filter((_, idx) => idx !== i);
                            onUpdate({ options: newOptions });
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-foreground transition-opacity"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {isSelected && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const newOptions = [
                          ...(field.options || []),
                          { value: `option${(field.options?.length || 0) + 1}`, label: '' },
                        ];
                        onUpdate({ options: newOptions });
                      }}
                      className="flex items-center gap-3 text-sm text-muted-foreground hover:text-foreground"
                    >
                      {field.type === 'radio' ? (
                        <Circle className="h-5 w-5" />
                      ) : (
                        <CheckSquare className="h-5 w-5" />
                      )}
                      <span>Add option</span>
                    </button>
                  )}
                </div>
              )}

              {field.type === 'select' && (
                <div className="space-y-2">
                  {field.options?.map((option, i) => (
                    <div key={i} className="flex items-center gap-3 group">
                      <span className="text-sm text-muted-foreground w-4">{i + 1}.</span>
                      <input
                        type="text"
                        value={option.label}
                        onChange={(e) => {
                          const newOptions = [...(field.options || [])];
                          newOptions[i] = {
                            value: e.target.value.toLowerCase().replace(/\s+/g, '_'),
                            label: e.target.value,
                          };
                          onUpdate({ options: newOptions });
                        }}
                        placeholder={`Option ${i + 1}`}
                        className="flex-1 text-sm text-foreground bg-transparent border-0 border-b border-transparent hover:border-border focus:border-zinc-500 focus:ring-0 px-0 placeholder:text-muted-foreground"
                      />
                      {isSelected && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const newOptions = field.options?.filter((_, idx) => idx !== i);
                            onUpdate({ options: newOptions });
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-foreground transition-opacity"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {isSelected && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const newOptions = [
                          ...(field.options || []),
                          { value: `option${(field.options?.length || 0) + 1}`, label: '' },
                        ];
                        onUpdate({ options: newOptions });
                      }}
                      className="flex items-center gap-3 text-sm text-muted-foreground hover:text-foreground"
                    >
                      <span className="w-4">{(field.options?.length || 0) + 1}.</span>
                      <span>Add option</span>
                    </button>
                  )}
                </div>
              )}

              {(field.type === 'date' || field.type === 'datetime') && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-5 w-5" />
                  <span>Month, day, year</span>
                </div>
              )}

              {field.type === 'file' && (
                <div className="border border-dashed border-border rounded-lg p-4 text-center text-sm text-muted-foreground">
                  <Upload className="h-6 w-6 mx-auto mb-1" />
                  File upload
                </div>
              )}

              {field.type === 'signature' && (
                <div className="border border-dashed border-border rounded-lg p-4 text-center text-sm text-muted-foreground">
                  <PenNib className="h-6 w-6 mx-auto mb-1" />
                  Signature field
                </div>
              )}

              {(field.type === 'email' || field.type === 'phone' || field.type === 'number') && (
                <div className="text-sm text-muted-foreground border-b border-border border-dotted pb-2">
                  {field.type === 'email' && 'Email address'}
                  {field.type === 'phone' && 'Phone number'}
                  {field.type === 'number' && 'Number'}
                </div>
              )}
            </div>
          </div>

          {/* Field Type Selector (when selected) */}
          {isSelected && (
            <div className="flex-shrink-0">
              <select
                value={field.type}
                onChange={(e) => {
                  const newType = e.target.value as FormFieldType;
                  const needsOptions = ['select', 'multiselect', 'radio', 'checkbox'].includes(newType);
                  const currentHasOptions = hasOptions;

                  onUpdate({
                    type: newType,
                    options: needsOptions && !currentHasOptions
                      ? [{ value: 'option1', label: 'Option 1' }]
                      : needsOptions ? field.options : undefined,
                  });
                }}
                className="px-3 py-2 bg-card border border-border rounded-lg text-sm text-foreground focus:border-zinc-500 focus:ring-0"
              >
                {fieldTypes.map((ft) => (
                  <option key={ft.type} value={ft.type}>{ft.label}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Bottom Actions */}
        {isSelected && (
          <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveUp();
                }}
                disabled={index === 0}
                className={cn(
                  'p-2 rounded-lg transition-colors',
                  index === 0
                    ? 'text-zinc-700 cursor-not-allowed'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
                title="Move up"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveDown();
                }}
                disabled={index === totalFields - 1}
                className={cn(
                  'p-2 rounded-lg transition-colors',
                  index === totalFields - 1
                    ? 'text-zinc-700 cursor-not-allowed'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
                title="Move down"
              >
                <ArrowDown className="h-5 w-5" />
              </button>
              <div className="w-px h-5 bg-muted mx-1" />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate();
                }}
                className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
                title="Duplicate"
              >
                <Copy className="h-5 w-5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove();
                }}
                className="p-2 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                title="Delete"
              >
                <Trash className="h-5 w-5" />
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">Required</span>
              <ToggleSwitch
                checked={field.required}
                onChange={(checked) => onUpdate({ required: checked })}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Toggle Switch Component
interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleSwitch({ checked, onChange }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={cn(
        'relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out',
        checked ? 'bg-emerald-500' : 'bg-zinc-700'
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out',
          checked ? 'translate-x-4' : 'translate-x-0'
        )}
      />
    </button>
  );
}
