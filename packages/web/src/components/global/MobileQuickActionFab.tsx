import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useIsMobile } from '../../hooks/use-mobile';
import { cn } from '../../lib/utils';
import {
  Plus,
  X,
  CheckSquare,
  Note,
  File,
  Calendar,
  User,
  ChatCircle,
  Ticket,
  Kanban,
} from '@phosphor-icons/react';

interface QuickAction {
  icon: React.ElementType;
  label: string;
  color: string;
  onClick: () => void;
}

export default function MobileQuickActionFab() {
  const [isOpen, setIsOpen] = useState(false);
  const fabRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (fabRef.current && !fabRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Don't render on desktop
  if (!isMobile) {
    return null;
  }

  const quickActions: QuickAction[] = [
    {
      icon: CheckSquare,
      label: 'Add Task',
      color: 'bg-blue-500',
      onClick: () => {
        navigate('/tasks?create=true');
        setIsOpen(false);
      },
    },
    {
      icon: Note,
      label: 'Quick Note',
      color: 'bg-amber-500',
      onClick: () => {
        // Dispatch custom event to open notepad
        window.dispatchEvent(new CustomEvent('open-notepad'));
        setIsOpen(false);
      },
    },
    {
      icon: File,
      label: 'Upload File',
      color: 'bg-green-500',
      onClick: () => {
        navigate('/files?upload=true');
        setIsOpen(false);
      },
    },
    {
      icon: Calendar,
      label: 'New Event',
      color: 'bg-purple-500',
      onClick: () => {
        navigate('/calendar?create=true');
        setIsOpen(false);
      },
    },
    {
      icon: User,
      label: 'Add Contact',
      color: 'bg-indigo-500',
      onClick: () => {
        navigate('/contacts/new');
        setIsOpen(false);
      },
    },
    {
      icon: ChatCircle,
      label: 'New Message',
      color: 'bg-cyan-500',
      onClick: () => {
        navigate('/messages?compose=true');
        setIsOpen(false);
      },
    },
    {
      icon: Ticket,
      label: 'New Ticket',
      color: 'bg-red-500',
      onClick: () => {
        navigate('/tickets?create=true');
        setIsOpen(false);
      },
    },
    {
      icon: Kanban,
      label: 'New Project',
      color: 'bg-teal-500',
      onClick: () => {
        navigate('/projects?create=true');
        setIsOpen(false);
      },
    },
  ];

  return (
    <div ref={fabRef} className="fixed bottom-6 right-6 z-50">
      {/* Action buttons - fly out upward */}
      {isOpen && (
        <div className="absolute bottom-16 right-0 flex flex-col-reverse gap-3 pb-2">
          {quickActions.map((action, index) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                onClick={action.onClick}
                className={cn(
                  'flex items-center gap-3 px-4 py-2.5 rounded-full shadow-lg',
                  'bg-white dark:bg-zinc-800 border border-border',
                  'hover:scale-105 active:scale-95 transition-all',
                  'animate-in slide-in-from-bottom-4 fade-in duration-200'
                )}
                style={{ animationDelay: `${index * 30}ms` }}
              >
                <div className={cn('w-8 h-8 rounded-full flex items-center justify-center', action.color)}>
                  <Icon className="h-4 w-4 text-white" weight="bold" />
                </div>
                <span className="text-sm font-medium text-foreground whitespace-nowrap">
                  {action.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main FAB button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'w-14 h-14 rounded-full shadow-lg flex items-center justify-center',
          'transition-all duration-200',
          isOpen
            ? 'bg-zinc-800 dark:bg-zinc-200 rotate-45'
            : 'bg-primary hover:bg-primary/90'
        )}
      >
        {isOpen ? (
          <X className="h-6 w-6 text-white dark:text-zinc-800" weight="bold" />
        ) : (
          <Plus className="h-6 w-6 text-white" weight="bold" />
        )}
      </button>

      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/20 backdrop-blur-sm -z-10"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}
