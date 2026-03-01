import { useState, useRef, useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { toast } from '../../stores/notificationStore';
import {
  useUpdateModuleConfig,
  useCreateCustomModule,
  settingsKeys,
} from '../../services/settings.api';
import {
  useCreateContactLifecycleConfig,
  contactKeys,
} from '../../services/contacts.api';
import type { CoreModuleId } from '@standard/shared';
import { ArrowDown, ArrowRight, ArrowsClockwise, ChartBar, Calendar, Check, CheckSquare, CircleNotch, CurrencyDollar, Database, FileText, FolderOpen, GitBranch, Package, PaperPlaneTilt, Robot, Sparkle, Stack, Users, FlowArrow } from '@phosphor-icons/react';

// Types
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: ConfigAction[];
}

interface ConfigAction {
  type: 'create_form' | 'create_contact_type' | 'create_workflow' | 'create_document_type' | 'configure_module' | 'create_custom_module';
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'error';
  details?: Record<string, unknown>;
}

interface ModuleConfig {
  moduleId: string;
  singularLabel: string;
  pluralLabel: string;
  icon?: string;
}

interface ContactTypeConfig {
  name: string;
  label: string;
  states: string[];
}

interface FormConfig {
  name: string;
  category: string;
  fields: Array<{
    key: string;
    label: string;
    type: string;
    required?: boolean;
  }>;
}

interface DocumentTypeConfig {
  name: string;
  label: string;
  description?: string;
}

interface FlowArrowConfig {
  name: string;
  description?: string;
  triggerType?: string;
  steps?: unknown[];
}

interface CustomModuleConfig {
  name: string;
  singularLabel: string;
  pluralLabel: string;
  description?: string;
  fields?: unknown[];
}

interface PendingConfiguration {
  modules: ModuleConfig[];
  contactTypes: ContactTypeConfig[];
  forms: FormConfig[];
  documentTypes: DocumentTypeConfig[];
  workflows: FlowArrowConfig[];
  customModules: CustomModuleConfig[];
}

const MODULE_ICONS: Record<string, React.ElementType> = {
  contacts: Users,
  assets: Package,
  tasks: CheckSquare,
  calendar: Calendar,
  documents: FolderOpen,
  invoices: CurrencyDollar,
  workflows: GitBranch,
  reports: ChartBar,
};

// System prompt for the AI
const SYSTEM_PROMPT = `You are an AI assistant helping users configure their business management system. Your goal is to understand their business needs and help them customize the system.

You can help configure:
1. **Contact Types** - Rename "Contacts" to fit their industry (Tenants, Patients, Clients, Members, etc.) with lifecycle states
2. **Asset Types** - Rename "Assets" to their needs (Properties, Vehicles, Equipment, Units, etc.)
3. **Intake Forms** - Forms to collect information with custom fields
4. **Document Types** - Categories for documents (contracts, invoices, ID documents, etc.)
5. **FlowArrows** - Automated processes triggered by events
6. **Custom Modules** - Create entirely new entity types for their business

When a user describes what they need:
1. Ask clarifying questions if needed
2. Suggest a configuration tailored to their needs
3. Return a JSON configuration block wrapped in \`\`\`json

IMPORTANT: Always include complete field definitions for forms and complete configuration for all items.

Example JSON response:
\`\`\`json
{
  "actions": [
    {
      "type": "configure_module",
      "config": {
        "moduleId": "contacts",
        "singularLabel": "Tenant",
        "pluralLabel": "Tenants"
      }
    },
    {
      "type": "configure_module",
      "config": {
        "moduleId": "assets",
        "singularLabel": "Unit",
        "pluralLabel": "Units"
      }
    },
    {
      "type": "create_contact_type",
      "config": {
        "name": "tenant",
        "label": "Tenant",
        "states": ["prospect", "applicant", "active", "past"]
      }
    },
    {
      "type": "create_form",
      "config": {
        "name": "Tenant Application",
        "category": "intake",
        "fields": [
          {"key": "firstName", "label": "First Name", "type": "text", "required": true},
          {"key": "lastName", "label": "Last Name", "type": "text", "required": true},
          {"key": "email", "label": "Email", "type": "email", "required": true},
          {"key": "phone", "label": "Phone", "type": "phone", "required": false}
        ]
      }
    },
    {
      "type": "create_document_type",
      "config": {
        "name": "rental_agreement",
        "label": "Rental Agreement",
        "description": "Lease contracts for tenants"
      }
    },
    {
      "type": "create_workflow",
      "config": {
        "name": "New Tenant Onboarding",
        "description": "Automated workflow when a new tenant signs up",
        "triggerType": "contact_created"
      }
    },
    {
      "type": "create_custom_module",
      "config": {
        "name": "maintenance_requests",
        "singularLabel": "Maintenance Request",
        "pluralLabel": "Maintenance Requests",
        "description": "Track and manage maintenance requests",
        "fields": [
          {"key": "title", "label": "Title", "type": "text", "required": true},
          {"key": "description", "label": "Description", "type": "textarea"},
          {"key": "priority", "label": "Priority", "type": "select", "options": ["low", "medium", "high"]}
        ]
      }
    }
  ],
  "summary": "I'll configure your system for property management with Tenants, Units, and maintenance tracking."
}
\`\`\`

Be friendly, conversational, and focus on showing the value of the system. Help them visualize their complete system architecture.`;

export default function AIAssistantPage() {
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Mutation hooks
  const updateModuleConfig = useUpdateModuleConfig();
  const createCustomModule = useCreateCustomModule();
  const createContactLifecycleConfig = useCreateContactLifecycleConfig();

  // Pending configuration state
  const [pendingConfig, setPendingConfig] = useState<PendingConfiguration>({
    modules: [],
    contactTypes: [],
    forms: [],
    documentTypes: [],
    workflows: [],
    customModules: [],
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const updateConfigFromActions = useCallback((actions: ConfigAction[]) => {
    setPendingConfig(prev => {
      const newConfig = { ...prev };

      actions.forEach(action => {
        const details = action.details as any;

        switch (action.type) {
          case 'configure_module':
            if (details?.moduleId) {
              const existingIdx = newConfig.modules.findIndex(m => m.moduleId === details.moduleId);
              const moduleConfig: ModuleConfig = {
                moduleId: details.moduleId,
                singularLabel: details.singularLabel,
                pluralLabel: details.pluralLabel,
                icon: details.icon,
              };
              if (existingIdx >= 0) {
                newConfig.modules[existingIdx] = moduleConfig;
              } else {
                newConfig.modules = [...newConfig.modules, moduleConfig];
              }
            }
            break;

          case 'create_contact_type':
            if (details?.name) {
              const exists = newConfig.contactTypes.some(ct => ct.name === details.name);
              if (!exists) {
                newConfig.contactTypes = [...newConfig.contactTypes, {
                  name: details.name,
                  label: details.label || details.name,
                  states: details.states || ['new', 'active', 'inactive'],
                }];
              }
            }
            break;

          case 'create_form':
            if (details?.name) {
              const exists = newConfig.forms.some(f => f.name === details.name);
              if (!exists) {
                newConfig.forms = [...newConfig.forms, {
                  name: details.name,
                  category: details.category || 'intake',
                  fields: details.fields || [],
                }];
              }
            }
            break;

          case 'create_document_type':
            if (details?.name || details?.label) {
              const name = details.name || details.label?.toLowerCase().replace(/\s+/g, '_');
              const exists = newConfig.documentTypes.some(d => d.name === name);
              if (!exists) {
                newConfig.documentTypes = [...newConfig.documentTypes, {
                  name,
                  label: details.label || details.name,
                  description: details.description,
                }];
              }
            }
            break;

          case 'create_workflow':
            if (details?.name) {
              const exists = newConfig.workflows.some(w => w.name === details.name);
              if (!exists) {
                newConfig.workflows = [...newConfig.workflows, {
                  name: details.name,
                  description: details.description,
                  triggerType: details.triggerType,
                  steps: details.steps,
                }];
              }
            }
            break;

          case 'create_custom_module':
            if (details?.name || details?.singularLabel) {
              const name = details.name || details.singularLabel?.toLowerCase().replace(/\s+/g, '_');
              const exists = newConfig.customModules.some(cm => cm.name === name);
              if (!exists) {
                newConfig.customModules = [...newConfig.customModules, {
                  name,
                  singularLabel: details.singularLabel,
                  pluralLabel: details.pluralLabel,
                  description: details.description,
                  fields: details.fields,
                }];
              }
            }
            break;
        }
      });

      return newConfig;
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/v1/ai/setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accessToken') || ''}`,
        },
        body: JSON.stringify({
          messages: [...messages, userMessage].map((m) => ({
            role: m.role,
            content: m.content,
          })),
          systemPrompt: SYSTEM_PROMPT,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get AI response');
      }

      const data = await response.json();
      const assistantContent = data.data?.content || data.content || 'I apologize, but I encountered an error. Please try again.';

      // Parse actions from response
      const { actions } = parseResponse(assistantContent);

      // Update pending config with actions
      if (actions.length > 0) {
        updateConfigFromActions(actions);
      }

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: assistantContent.replace(/```json[\s\S]*?```/g, '').trim(),
        actions,
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'I apologize, but I encountered an error. Please try again.',
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const parseResponse = (content: string): { actions: ConfigAction[] } => {
    const jsonMatch = content.match(/```json([\s\S]*?)```/);
    if (!jsonMatch) return { actions: [] };

    try {
      const parsed = JSON.parse(jsonMatch[1]);
      const actions = parsed.actions?.map((action: any) => ({
        type: action.type,
        description: getActionDescription(action),
        status: 'pending' as const,
        details: action.config,
      })) || [];

      return { actions };
    } catch (e) {
      console.error('Failed to parse response:', e);
      return { actions: [] };
    }
  };

  const getActionDescription = (action: any): string => {
    switch (action.type) {
      case 'configure_module':
        return `Rename ${action.config?.moduleId} to "${action.config?.pluralLabel}"`;
      case 'create_contact_type':
        return `Create "${action.config?.label || action.config?.name}" contact type`;
      case 'create_form':
        return `Create "${action.config?.name}" form`;
      case 'create_workflow':
        return `Create "${action.config?.name}" workflow`;
      case 'create_document_type':
        return `Create "${action.config?.label || action.config?.name}" document type`;
      case 'create_custom_module':
        return `Create "${action.config?.pluralLabel}" module`;
      default:
        return action.type;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const applyConfiguration = async () => {
    setIsApplying(true);
    let successCount = 0;
    let errorCount = 0;

    try {
      // Apply module configurations
      for (const module of pendingConfig.modules) {
        try {
          await updateModuleConfig.mutateAsync({
            moduleId: module.moduleId as CoreModuleId,
            singularLabel: module.singularLabel,
            pluralLabel: module.pluralLabel,
            enabled: true,
          });
          successCount++;
        } catch (err) {
          console.error(`Failed to update module ${module.moduleId}:`, err);
          errorCount++;
        }
      }

      // Apply contact type configurations
      for (const contactType of pendingConfig.contactTypes) {
        try {
          await createContactLifecycleConfig.mutateAsync({
            contactType: contactType.name,
            states: contactType.states.map((state, index) => ({
              name: state.toLowerCase().replace(/\s+/g, '_'),
              label: state.charAt(0).toUpperCase() + state.slice(1),
              order: index,
              isInitial: index === 0,
              isFinal: index === contactType.states.length - 1,
              allowedTransitions: contactType.states
                .filter((_, i) => i !== index)
                .map(s => s.toLowerCase().replace(/\s+/g, '_')),
            })),
          });
          successCount++;
        } catch (err) {
          console.error(`Failed to create contact type ${contactType.name}:`, err);
          errorCount++;
        }
      }

      // Apply custom module configurations
      for (const customModule of pendingConfig.customModules) {
        try {
          await createCustomModule.mutateAsync({
            name: customModule.name,
            singularLabel: customModule.singularLabel,
            pluralLabel: customModule.pluralLabel,
            description: customModule.description,
            fields: (customModule.fields || []).map((field: any, index: number) => ({
              key: field.key,
              label: field.label,
              type: field.type,
              required: field.required || false,
              options: field.options?.map((opt: string) => ({ value: opt, label: opt })),
              sortOrder: index,
            })),
          });
          successCount++;
        } catch (err) {
          console.error(`Failed to create custom module ${customModule.name}:`, err);
          errorCount++;
        }
      }

      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: settingsKeys.moduleConfigs() });
      queryClient.invalidateQueries({ queryKey: settingsKeys.customModules() });
      queryClient.invalidateQueries({ queryKey: contactKeys.lifecycle() });

      if (successCount > 0) {
        toast.success(`Applied ${successCount} configuration${successCount > 1 ? 's' : ''} successfully!`);
      }
      if (errorCount > 0) {
        toast.error(`Failed to apply ${errorCount} configuration${errorCount > 1 ? 's' : ''}`);
      }

      // Clear pending config
      setPendingConfig({
        modules: [],
        contactTypes: [],
        forms: [],
        documentTypes: [],
        workflows: [],
        customModules: [],
      });

    } catch (error) {
      toast.error('Failed to apply configuration');
    } finally {
      setIsApplying(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setPendingConfig({
      modules: [],
      contactTypes: [],
      forms: [],
      documentTypes: [],
      workflows: [],
      customModules: [],
    });
  };

  const suggestions = [
    "I want to rename Contacts to Clients with stages: Lead, Prospect, Active, Inactive",
    "Create a custom module for tracking Projects with name, status, and deadline fields",
    "Set up contact types for a medical practice with Patients and their lifecycle",
    "I need a property management setup with Tenants, Units, and Maintenance Requests",
  ];

  const hasConfig = pendingConfig.modules.length > 0 ||
                    pendingConfig.contactTypes.length > 0 ||
                    pendingConfig.forms.length > 0 ||
                    pendingConfig.customModules.length > 0;

  return (
    <div className="h-[calc(100vh-180px)] flex bg-card rounded-lg border border-border overflow-hidden">
      {/* Chat Panel */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-purple-500 to-primary flex items-center justify-center">
              <Robot className="h-5 w-5 text-foreground" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-foreground">AI Configuration Assistant</h1>
              <p className="text-xs text-muted-foreground">Describe what you need and I'll configure it for you</p>
            </div>
          </div>
          {messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearChat}>
              <ArrowsClockwise className="h-4 w-4 mr-1" />
              Clear
            </Button>
          )}
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {messages.length === 0 && (
            <div className="text-center py-8">
              <div className="h-16 w-16 rounded-full bg-gradient-to-br from-purple-100 to-primary-100 flex items-center justify-center mx-auto mb-4">
                <Sparkle className="h-8 w-8 text-purple-500" />
              </div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                How can I help configure your system?
              </h2>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-6">
                I can help you rename modules, create contact types, set up custom modules, and more.
              </p>

              {/* Suggestions */}
              <div className="grid grid-cols-1 gap-2 max-w-lg mx-auto">
                {suggestions.map((suggestion, i) => (
                  <button
                    key={i}
                    onClick={() => setInput(suggestion)}
                    className="text-left p-3 rounded-lg border border-border bg-card hover:border-blue-300 hover:bg-blue-50 transition-colors group"
                  >
                    <p className="text-sm text-foreground group-hover:text-foreground">
                      {suggestion}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  'flex',
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                )}
              >
                <div
                  className={cn(
                    'max-w-[85%] rounded-xl px-4 py-3',
                    message.role === 'user'
                      ? 'bg-primary text-foreground'
                      : 'bg-muted text-foreground'
                  )}
                >
                  <p className="whitespace-pre-wrap text-sm">{message.content}</p>

                  {/* Actions */}
                  {message.actions && message.actions.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-border/50 pt-3">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                        Pending Configuration
                      </p>
                      {message.actions.map((action, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-2 text-sm"
                        >
                          <div className="h-4 w-4 rounded-full bg-yellow-500 flex items-center justify-center flex-shrink-0">
                            <Check className="h-2.5 w-2.5 text-foreground" />
                          </div>
                          <span className="text-muted-foreground">
                            {action.description}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-muted rounded-xl px-4 py-3">
                  <div className="flex items-center gap-2">
                    <CircleNotch className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-muted-foreground text-sm">Thinking...</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="px-4 py-3 border-t border-border">
          <form onSubmit={handleSubmit} className="relative">
            <div className="relative bg-card rounded-xl border border-border focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-primary-100 transition-all">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe what you want to configure..."
                rows={1}
                className="w-full px-4 py-3 pr-12 bg-transparent resize-none focus:outline-none text-foreground placeholder-gray-400 text-sm"
                style={{ minHeight: '48px', maxHeight: '120px' }}
                onInput={(e) => {
                  const target = e.target as HTMLTextAreaElement;
                  target.style.height = 'auto';
                  target.style.height = Math.min(target.scrollHeight, 120) + 'px';
                }}
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className={cn(
                  'absolute right-2 bottom-2 h-8 w-8 rounded-lg flex items-center justify-center transition-all',
                  input.trim() && !isLoading
                    ? 'bg-primary text-foreground hover:opacity-90'
                    : 'bg-muted text-muted-foreground cursor-not-allowed'
                )}
              >
                {isLoading ? (
                  <CircleNotch className="h-4 w-4 animate-spin" />
                ) : (
                  <PaperPlaneTilt className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Right Panel - Configuration Preview */}
      <aside className="w-72 bg-card border-l border-border flex flex-col flex-shrink-0">
        <div className="p-4 border-b border-border">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <FlowArrow className="h-4 w-4 text-primary" />
            Pending Changes
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            Review and apply configuration changes
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {!hasConfig ? (
            <div className="text-center py-8">
              <div className="h-12 w-12 rounded-full bg-gray-200 flex items-center justify-center mx-auto mb-3">
                <Stack className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">
                Describe your configuration needs to see pending changes
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Contact Types */}
              {pendingConfig.contactTypes.length > 0 && (
                <FlowchartSection
                  title="Contact Types"
                  icon={Users}
                  items={pendingConfig.contactTypes.map(ct => ({
                    name: ct.label,
                    detail: ct.states.join(' → '),
                  }))}
                />
              )}

              {/* Forms */}
              {pendingConfig.forms.length > 0 && (
                <>
                  {pendingConfig.contactTypes.length > 0 && <FlowchartArrow />}
                  <FlowchartSection
                    title="Forms"
                    icon={FileText}
                    items={pendingConfig.forms.map(f => ({
                      name: f.name,
                      detail: `${f.fields.length} fields`,
                    }))}
                  />
                </>
              )}

              {/* FlowArrows */}
              {pendingConfig.workflows.length > 0 && (
                <>
                  {(pendingConfig.contactTypes.length > 0 || pendingConfig.forms.length > 0) && <FlowchartArrow />}
                  <FlowchartSection
                    title="FlowArrows"
                    icon={GitBranch}
                    items={pendingConfig.workflows.map(w => ({
                      name: w.name,
                      detail: w.triggerType || 'manual',
                    }))}
                  />
                </>
              )}

              {/* Document Types */}
              {pendingConfig.documentTypes.length > 0 && (
                <>
                  {(pendingConfig.contactTypes.length > 0 || pendingConfig.forms.length > 0 || pendingConfig.workflows.length > 0) && <FlowchartArrow />}
                  <FlowchartSection
                    title="Document Types"
                    icon={FolderOpen}
                    items={pendingConfig.documentTypes.map(d => ({
                      name: d.label,
                      detail: d.description || '',
                    }))}
                  />
                </>
              )}

              {/* Custom Modules */}
              {pendingConfig.customModules.length > 0 && (
                <>
                  <div className="border-t border-border my-3" />
                  <FlowchartSection
                    title="Custom Modules"
                    icon={Database}
                    items={pendingConfig.customModules.map(cm => ({
                      name: cm.pluralLabel,
                      detail: cm.description || '',
                    }))}
                  />
                </>
              )}

              {/* Module Customizations */}
              {pendingConfig.modules.length > 0 && (
                <>
                  <div className="border-t border-border my-3" />
                  <div className="mb-3">
                    <div className="flex items-center gap-2 mb-2">
                      <Stack className="h-4 w-4 text-primary" />
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Module Labels</span>
                    </div>
                    <div className="space-y-1 ml-6">
                      {pendingConfig.modules.map((m, i) => {
                        const Icon = MODULE_ICONS[m.moduleId] || Package;
                        return (
                          <div key={i} className="flex items-center gap-2 py-1 px-2 rounded hover:bg-accent">
                            <Icon className="h-4 w-4 text-primary" />
                            <span className="text-sm text-muted-foreground">{m.moduleId}</span>
                            <ArrowRight className="h-3 w-3 text-muted-foreground" />
                            <span className="text-sm text-foreground font-semibold">{m.pluralLabel}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Apply Button */}
        <div className="p-4 border-t border-border">
          <Button
            onClick={applyConfiguration}
            disabled={!hasConfig || isApplying}
            className="w-full"
          >
            {isApplying ? (
              <>
                <CircleNotch className="h-4 w-4 mr-2 animate-spin" />
                Applying...
              </>
            ) : (
              <>
                <Check className="h-4 w-4 mr-2" />
                Apply Configuration
              </>
            )}
          </Button>
          {hasConfig && (
            <p className="text-center text-xs text-muted-foreground mt-2">
              {pendingConfig.modules.length + pendingConfig.contactTypes.length + pendingConfig.customModules.length} changes pending
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}

// Flowchart Section Component
function FlowchartSection({
  title,
  icon: Icon,
  items
}: {
  title: string;
  icon: React.ElementType;
  items: { name: string; detail?: string }[];
}) {
  return (
    <div className="mb-3">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="h-4 w-4 text-primary" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{title}</span>
      </div>
      <div className="space-y-1 ml-6">
        {items.map((item, i) => (
          <div key={i} className="flex items-center gap-2 py-1 px-2 rounded hover:bg-accent">
            <div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-sm text-foreground truncate">{item.name}</p>
              {item.detail && (
                <p className="text-xs text-muted-foreground truncate">{item.detail}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Flowchart Arrow Component
function FlowchartArrow() {
  return (
    <div className="flex justify-center py-0.5 ml-6">
      <ArrowDown className="h-3 w-3 text-muted-foreground" />
    </div>
  );
}
