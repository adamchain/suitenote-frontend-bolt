import { useState, useRef, useEffect } from 'react';
import { cn } from '../../lib/utils';
import { useAuthStore } from '../../stores/authStore';
import { CaretRight, Check, CircleNotch, PaperPlaneTilt, Sparkle } from '@phosphor-icons/react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: ConfigAction[];
}

interface ConfigAction {
  type: 'create_form' | 'create_contact_type' | 'create_workflow' | 'create_document_type' | 'configure_module';
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'error';
  details?: Record<string, unknown>;
}

const SYSTEM_PROMPT = `You are an AI assistant helping users set up their business management system. You can help configure:

1. **Contact Types** - Different types of contacts (clients, vendors, leads, patients, tenants, etc.) with custom lifecycle states
2. **Intake Forms** - Forms to collect information that maps to contacts, with fields like name, email, phone, address, custom fields
3. **Document Types** - Categories for documents (contracts, invoices, receipts, ID documents, etc.)
4. **Workflows** - Automated processes triggered by events (new contact, form submission, state changes)
5. **Custom Modules** - Track custom entities specific to their business (properties, vehicles, equipment, etc.)

When a user describes their needs:
1. Ask clarifying questions if needed
2. Summarize what you'll create
3. Return a JSON configuration block wrapped in \`\`\`json that describes the actions to take

Example JSON response:
\`\`\`json
{
  "actions": [
    {
      "type": "create_contact_type",
      "config": {
        "name": "client",
        "label": "Client",
        "states": ["new", "active", "inactive"]
      }
    },
    {
      "type": "create_form",
      "config": {
        "name": "Client Intake",
        "category": "intake",
        "fields": [
          {"key": "firstName", "label": "First Name", "type": "text", "required": true, "mapsTo": "contact.firstName"},
          {"key": "lastName", "label": "Last Name", "type": "text", "required": true, "mapsTo": "contact.lastName"},
          {"key": "email", "label": "Email", "type": "email", "required": true, "mapsTo": "contact.email"}
        ]
      }
    }
  ],
  "summary": "I'll create a Client contact type and an intake form with the fields you specified."
}
\`\`\`

Be conversational, helpful, and thorough. Guide users through setting up their entire system.`;

export default function AISetupPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { tokens } = useAuthStore();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    inputRef.current?.focus();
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
    setShowWelcome(false);
    setIsLoading(true);

    try {
      const response = await fetch('/api/v1/ai/setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokens?.accessToken || ''}`,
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

      // Parse any actions from the response
      const actions = parseActionsFromResponse(assistantContent);

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: assistantContent.replace(/```json[\s\S]*?```/g, '').trim(),
        actions,
      };

      setMessages((prev) => [...prev, assistantMessage]);

      // Execute actions if any
      if (actions.length > 0) {
        executeActions(actions, assistantMessage.id);
      }
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'I apologize, but I encountered an error connecting to the AI service. Please make sure the API is configured and try again.',
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const parseActionsFromResponse = (content: string): ConfigAction[] => {
    const jsonMatch = content.match(/```json([\s\S]*?)```/);
    if (!jsonMatch) return [];

    try {
      const parsed = JSON.parse(jsonMatch[1]);
      if (parsed.actions && Array.isArray(parsed.actions)) {
        return parsed.actions.map((action: any) => ({
          type: action.type,
          description: getActionDescription(action),
          status: 'pending' as const,
          details: action.config,
        }));
      }
    } catch (e) {
      console.error('Failed to parse actions:', e);
    }
    return [];
  };

  const getActionDescription = (action: any): string => {
    switch (action.type) {
      case 'create_contact_type':
        return `Create "${action.config?.label || action.config?.name}" contact type`;
      case 'create_form':
        return `Create "${action.config?.name}" form with ${action.config?.fields?.length || 0} fields`;
      case 'create_workflow':
        return `Create "${action.config?.name}" workflow`;
      case 'create_document_type':
        return `Create "${action.config?.label || action.config?.name}" document type`;
      case 'configure_module':
        return `Configure ${action.config?.module} module`;
      default:
        return action.type;
    }
  };

  const executeActions = async (actions: ConfigAction[], messageId: string) => {
    for (let i = 0; i < actions.length; i++) {
      // Update status to in_progress
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                actions: m.actions?.map((a, idx) =>
                  idx === i ? { ...a, status: 'in_progress' as const } : a
                ),
              }
            : m
        )
      );

      try {
        await executeAction(actions[i]);

        // Update status to completed
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  actions: m.actions?.map((a, idx) =>
                    idx === i ? { ...a, status: 'completed' as const } : a
                  ),
                }
              : m
          )
        );
      } catch (error) {
        // Update status to error
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  actions: m.actions?.map((a, idx) =>
                    idx === i ? { ...a, status: 'error' as const } : a
                  ),
                }
              : m
          )
        );
      }

      // Small delay between actions
      await new Promise((r) => setTimeout(r, 500));
    }
  };

  const executeAction = async (action: ConfigAction): Promise<void> => {
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${tokens?.accessToken || ''}`,
    };

    switch (action.type) {
      case 'create_contact_type': {
        const config = action.details as any;
        await fetch('/api/v1/contacts/lifecycle-configs', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            contactType: config.name,
            states: (config.states || ['new', 'active', 'inactive']).map((s: string, i: number) => ({
              name: s,
              label: s.charAt(0).toUpperCase() + s.slice(1),
              order: i + 1,
              isInitial: i === 0,
              isFinal: i === (config.states?.length || 3) - 1,
              allowedTransitions: i < (config.states?.length || 3) - 1 ? [config.states?.[i + 1] || 'active'] : [],
            })),
          }),
        });
        break;
      }

      case 'create_form': {
        const config = action.details as any;
        await fetch('/api/v1/forms/schemas', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            name: config.name,
            category: config.category || 'intake',
            fields: (config.fields || []).map((f: any, i: number) => ({
              key: f.key,
              label: f.label,
              type: f.type || 'text',
              required: f.required || false,
              sortOrder: i,
              placeholder: f.placeholder,
              helpText: f.helpText,
              options: f.options,
            })),
            submitButtonText: 'Submit',
            successMessage: 'Thank you for your submission!',
          }),
        });
        break;
      }

      case 'create_document_type': {
        const config = action.details as any;
        await fetch('/api/v1/documents/types', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            name: config.name?.toLowerCase().replace(/\s+/g, '_'),
            label: config.label || config.name,
            description: config.description,
            defaultVisibility: 'internal',
          }),
        });
        break;
      }

      case 'create_workflow': {
        const config = action.details as any;
        await fetch('/api/v1/workflows/templates', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            name: config.name,
            description: config.description,
            triggerType: config.triggerType || 'manual',
            allowedSubjectTypes: config.subjectTypes || ['contact'],
            steps: config.steps || [],
            isActive: false, // Create as draft
          }),
        });
        break;
      }

      default:
        console.log('Unknown action type:', action.type);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const suggestions = [
    "I run a property management company and need to track tenants, properties, and maintenance requests",
    "I need an intake form for new clients with name, email, phone, and how they heard about us",
    "Set up a law firm with client intake, document types for contracts and agreements, and case tracking",
    "I'm a veterinarian and need to track pets, owners, and appointment history",
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white flex flex-col">
      {/* Header */}
      <header className="p-6">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
            <Sparkle className="h-5 w-5 text-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-foreground">AI Setup Assistant</h1>
            <p className="text-sm text-muted-foreground">Describe your business and I'll configure everything for you</p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col max-w-4xl mx-auto w-full px-6">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto py-6 space-y-6">
          {showWelcome && messages.length === 0 && (
            <div className="text-center py-20">
              <div className="inline-flex items-center justify-center h-20 w-20 rounded-2xl bg-gradient-to-br from-primary-100 to-primary-200 mb-6">
                <Sparkle className="h-10 w-10 text-primary-600" />
              </div>
              <h2 className="text-3xl font-bold text-foreground mb-3">
                What would you like to set up?
              </h2>
              <p className="text-lg text-muted-foreground max-w-xl mx-auto mb-8">
                Describe your business and what you need. I'll create contact types, forms,
                workflows, and configure your system automatically.
              </p>

              {/* Suggestions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl mx-auto">
                {suggestions.map((suggestion, i) => (
                  <button
                    key={i}
                    onClick={() => setInput(suggestion)}
                    className="text-left p-4 rounded-xl border border-border bg-white hover:border-primary-300 hover:bg-primary-50 transition-colors group"
                  >
                    <p className="text-sm text-foreground group-hover:text-foreground line-clamp-2">
                      {suggestion}
                    </p>
                    <CaretRight className="h-4 w-4 text-muted-foreground group-hover:text-primary-500 mt-2" />
                  </button>
                ))}
              </div>
            </div>
          )}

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
                  'max-w-[80%] rounded-2xl px-5 py-3',
                  message.role === 'user'
                    ? 'bg-primary-600 text-foreground'
                    : 'bg-white border border-border text-foreground shadow-sm'
                )}
              >
                <p className="whitespace-pre-wrap">{message.content}</p>

                {/* Actions */}
                {message.actions && message.actions.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-border pt-3">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Configuration Actions
                    </p>
                    {message.actions.map((action, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 text-sm"
                      >
                        {action.status === 'pending' && (
                          <div className="h-5 w-5 rounded-full border-2 border-border" />
                        )}
                        {action.status === 'in_progress' && (
                          <CircleNotch className="h-5 w-5 text-primary-600 animate-spin" />
                        )}
                        {action.status === 'completed' && (
                          <div className="h-5 w-5 rounded-full bg-green-500 flex items-center justify-center">
                            <Check className="h-3 w-3 text-foreground" />
                          </div>
                        )}
                        {action.status === 'error' && (
                          <div className="h-5 w-5 rounded-full bg-red-500 flex items-center justify-center">
                            <span className="text-foreground text-xs">!</span>
                          </div>
                        )}
                        <span
                          className={cn(
                            action.status === 'completed' && 'text-muted-foreground line-through',
                            action.status === 'error' && 'text-red-600'
                          )}
                        >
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
              <div className="bg-white border border-border rounded-2xl px-5 py-3 shadow-sm">
                <div className="flex items-center gap-2">
                  <CircleNotch className="h-4 w-4 animate-spin text-primary-600" />
                  <span className="text-muted-foreground">Thinking...</span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="sticky bottom-0 pb-6 pt-4 bg-gradient-to-t from-white via-white to-transparent">
          <form onSubmit={handleSubmit} className="relative">
            <div className="relative bg-white rounded-2xl border border-border shadow-lg focus-within:border-primary-400 focus-within:ring-2 focus-within:ring-primary-100 transition-all">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe your business and what you need..."
                rows={1}
                className="w-full px-5 py-4 pr-14 bg-transparent resize-none focus:outline-none text-foreground placeholder-gray-400"
                style={{ minHeight: '56px', maxHeight: '200px' }}
                onInput={(e) => {
                  const target = e.target as HTMLTextAreaElement;
                  target.style.height = 'auto';
                  target.style.height = Math.min(target.scrollHeight, 200) + 'px';
                }}
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className={cn(
                  'absolute right-3 bottom-3 h-10 w-10 rounded-xl flex items-center justify-center transition-all',
                  input.trim() && !isLoading
                    ? 'bg-primary-600 text-foreground hover:bg-primary-700'
                    : 'bg-muted text-muted-foreground cursor-not-allowed'
                )}
              >
                {isLoading ? (
                  <CircleNotch className="h-5 w-5 animate-spin" />
                ) : (
                  <PaperPlaneTilt className="h-5 w-5" />
                )}
              </button>
            </div>
            <p className="text-center text-xs text-muted-foreground mt-3">
              Press Enter to send, Shift+Enter for new line
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
