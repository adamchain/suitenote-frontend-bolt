import { useState, useRef, useEffect } from 'react';
import { cn } from '../../lib/utils';
import { post } from '../../services/api';
import { CircleNotch, PaperPlaneTilt, Robot, X, Info } from '@phosphor-icons/react';

// Simple markdown renderer for AI responses
function renderMarkdown(text: string): React.ReactNode {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const processInlineMarkdown = (line: string): React.ReactNode => {
    // Process bold (**text** or __text__)
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    const boldRegex = /\*\*(.+?)\*\*|__(.+?)__/g;
    let match;

    while ((match = boldRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.slice(lastIndex, match.index));
      }
      parts.push(
        <strong key={match.index} className="font-semibold text-white">
          {match[1] || match[2]}
        </strong>
      );
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < line.length) {
      parts.push(line.slice(lastIndex));
    }

    return parts.length > 0 ? parts : line;
  };

  const flushList = () => {
    if (listItems.length > 0 && listType) {
      const ListTag = listType;
      elements.push(
        <ListTag key={elements.length} className={cn('text-sm space-y-1', listType === 'ol' ? 'list-decimal' : 'list-disc', 'ml-4 my-2')}>
          {listItems.map((item, i) => (
            <li key={i} className="text-zinc-300">{processInlineMarkdown(item)}</li>
          ))}
        </ListTag>
      );
      listItems = [];
      listType = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check for numbered list (1. item)
    const numberedMatch = line.match(/^\d+\.\s+(.+)$/);
    if (numberedMatch) {
      if (listType !== 'ol') {
        flushList();
        listType = 'ol';
      }
      listItems.push(numberedMatch[1]);
      continue;
    }

    // Check for bullet list (- item or * item)
    const bulletMatch = line.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      if (listType !== 'ul') {
        flushList();
        listType = 'ul';
      }
      listItems.push(bulletMatch[1]);
      continue;
    }

    // Not a list item, flush any pending list
    flushList();

    // Empty line
    if (!line.trim()) {
      elements.push(<div key={elements.length} className="h-2" />);
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={elements.length} className="text-sm text-zinc-300 leading-relaxed">
        {processInlineMarkdown(line)}
      </p>
    );
  }

  // Flush any remaining list
  flushList();

  return <div className="space-y-1">{elements}</div>;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface AIChatPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRESET_QUESTIONS = [
  'How do I create a custom module?',
  'How do workflows work?',
  'How do I import contacts?',
  'How do I set up online booking?',
];

export function AIChatPanel({ isOpen, onClose }: AIChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent, customInput?: string) => {
    e.preventDefault();
    const messageText = customInput || input.trim();
    if (!messageText || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: messageText,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const data = await post<{ content: string }>('/ai/chat', {
        messages: [...messages, userMessage].map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      const rawContent = data.content || 'I apologize, but I encountered an error. Please try again.';

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: rawContent,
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

  const handlePresetQuestion = (question: string) => {
    const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
    handleSubmit(fakeEvent, question);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed top-[10vh] right-4 bottom-4 w-full max-w-md bg-zinc-900 rounded-2xl shadow-2xl ring-1 ring-white/10 border border-white/5 flex flex-col z-50 overflow-hidden transition-all">
      {/* Header */}
      <div className="h-14 bg-zinc-900 border-b border-white/10 flex items-center justify-between px-4 flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
            <Robot className="h-5 w-5 text-blue-400" weight="fill" />
          </div>
          <div>
            <span className="font-semibold text-sm text-white block">Help Assistant</span>
            <span className="text-[10px] text-zinc-500">Ask questions about Suitenote</span>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 hover:bg-white/10 rounded-lg transition-colors text-zinc-400 hover:text-white"
          title="Close"
        >
          <X className="h-4 w-4" weight="bold" />
        </button>
      </div>

      {/* Notice Banner */}
      <div className="bg-blue-500/10 border-b border-white/10 px-3 py-2 flex items-start gap-2 flex-shrink-0">
        <Info className="h-4 w-4 text-blue-400 flex-shrink-0 mt-0.5" weight="fill" />
        <p className="text-[11px] text-blue-300 leading-tight">
          I'm here to answer questions about how to use Suitenote. I can't create or modify data for you.
        </p>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-zinc-900/50">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <div className="h-14 w-14 rounded-2xl bg-blue-500/20 flex items-center justify-center mb-4">
              <Robot className="h-7 w-7 text-blue-400" weight="fill" />
            </div>
            <h3 className="text-sm font-semibold text-white mb-1">How can I help you?</h3>
            <p className="text-xs text-zinc-500 mb-5 max-w-[240px]">
              Ask me anything about using Suitenote—modules, workflows, contacts, and more.
            </p>

            {/* Preset Questions */}
            <div className="w-full space-y-2">
              <p className="text-[10px] text-zinc-600 uppercase tracking-wider font-medium">Quick Questions</p>
              <div className="flex flex-wrap gap-1.5 justify-center">
                {PRESET_QUESTIONS.map((question, index) => (
                  <button
                    key={index}
                    onClick={() => handlePresetQuestion(question)}
                    className="text-xs bg-white/5 border border-white/10 text-zinc-300 px-3 py-1.5 rounded-full hover:bg-blue-500/20 hover:border-blue-500/30 hover:text-blue-300 transition-colors"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  'flex gap-2.5',
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                )}
              >
                {message.role === 'assistant' && (
                  <div className="flex-shrink-0 w-7 h-7 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <Robot className="h-4 w-4 text-blue-400" weight="fill" />
                  </div>
                )}
                <div
                  className={cn(
                    'max-w-[80%] rounded-2xl px-3.5 py-2.5',
                    message.role === 'user'
                      ? 'bg-blue-500 text-white rounded-br-md'
                      : 'bg-white/5 text-zinc-200 border border-white/10 rounded-bl-md'
                  )}
                >
                  {message.role === 'user' ? (
                    <p className="whitespace-pre-wrap leading-relaxed text-sm">{message.content}</p>
                  ) : (
                    renderMarkdown(message.content)
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-2.5 justify-start">
                <div className="flex-shrink-0 w-7 h-7 rounded-lg bg-blue-500/20 flex items-center justify-center">
                  <Robot className="h-4 w-4 text-blue-400" weight="fill" />
                </div>
                <div className="bg-white/5 border border-white/10 rounded-2xl rounded-bl-md px-4 py-3">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input Area */}
      <div className="border-t border-white/10 p-3 flex-shrink-0 bg-zinc-900">
        <form onSubmit={handleSubmit}>
          <div className="relative bg-white/5 rounded-xl border border-white/10 focus-within:border-blue-500/50 focus-within:ring-1 focus-within:ring-blue-500/20 transition-all">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question..."
              rows={1}
              className="w-full px-4 py-2.5 pr-11 bg-transparent resize-none focus:outline-none text-white placeholder-zinc-500 text-sm rounded-xl"
              style={{ minHeight: '42px', maxHeight: '80px' }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = 'auto';
                target.style.height = Math.min(target.scrollHeight, 80) + 'px';
              }}
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className={cn(
                'absolute right-2 bottom-2 h-7 w-7 rounded-lg flex items-center justify-center transition-all',
                input.trim() && !isLoading
                  ? 'bg-blue-500 text-white hover:bg-blue-600'
                  : 'bg-white/10 text-zinc-600 cursor-not-allowed'
              )}
            >
              {isLoading ? (
                <CircleNotch className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PaperPlaneTilt className="h-3.5 w-3.5" weight="fill" />
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
