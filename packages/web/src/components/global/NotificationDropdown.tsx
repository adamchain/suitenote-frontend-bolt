import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { formatRelativeTime } from '../../lib/utils';
import { useChatStore } from '../../stores/chatStore';
import {
  Bell,
  Calendar,
  ChatCircle,
  Check,
  CheckSquare,
  Checks,
  CurrencyDollar,
  FileText,
  Pulse,
  Users,
} from '@phosphor-icons/react';

// Types for notifications
interface Notification {
  id: string;
  type: 'contact_created' | 'task_assigned' | 'task_due' | 'event_reminder' | 'document_uploaded' | 'invoice_paid' | 'workflow_completed' | 'message';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  link?: string;
}

// Mock notifications - would be replaced with API hook
const mockNotifications: Notification[] = [
  {
    id: '1',
    type: 'task_assigned',
    title: 'New Task Assigned',
    message: 'You have been assigned a new task: "Review contract"',
    createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    read: false,
    link: '/tasks',
  },
  {
    id: '2',
    type: 'event_reminder',
    title: 'Meeting in 1 hour',
    message: 'Client consultation with John Smith',
    createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    read: false,
    link: '/calendar',
  },
  {
    id: '3',
    type: 'invoice_paid',
    title: 'Invoice Paid',
    message: 'Invoice #1023 has been paid - $2,500.00',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    read: true,
    link: '/invoices',
  },
];

export default function NotificationDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>(mockNotifications);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { unreadTotal: unreadMessages } = useChatStore();

  const unreadNotifications = notifications.filter((n) => !n.read).length;
  const totalUnread = unreadNotifications + unreadMessages;

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const getIcon = (type: Notification['type']) => {
    switch (type) {
      case 'contact_created':
        return <Users className="h-4 w-4 text-blue-400" />;
      case 'task_assigned':
      case 'task_due':
        return <CheckSquare className="h-4 w-4 text-yellow-400" />;
      case 'event_reminder':
        return <Calendar className="h-4 w-4 text-pink-400" />;
      case 'document_uploaded':
        return <FileText className="h-4 w-4 text-orange-400" />;
      case 'invoice_paid':
        return <CurrencyDollar className="h-4 w-4 text-green-400" />;
      case 'workflow_completed':
        return <Pulse className="h-4 w-4 text-purple-400" />;
      case 'message':
        return <ChatCircle className="h-4 w-4 text-blue-400" />;
      default:
        return <Bell className="h-4 w-4 text-zinc-400" />;
    }
  };

  // Combine notifications with unread messages indicator
  const allItems = [
    ...(unreadMessages > 0
      ? [
          {
            id: 'messages',
            type: 'message' as const,
            title: `${unreadMessages} unread message${unreadMessages > 1 ? 's' : ''}`,
            message: 'You have new messages waiting',
            createdAt: new Date().toISOString(),
            read: false,
            link: '/messages',
          },
        ]
      : []),
    ...notifications,
  ];

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
      >
        <Bell className="h-5 w-5" />
        {totalUnread > 0 && (
          <span className="absolute top-1 right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
            {totalUnread > 99 ? '99+' : totalUnread}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-zinc-900 rounded-xl shadow-2xl border border-zinc-800 z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
            <h3 className="font-semibold text-white">Notifications</h3>
            {unreadNotifications > 0 && (
              <button
                onClick={markAllAsRead}
                className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors"
              >
                <Checks className="h-3 w-3" />
                Mark all read
              </button>
            )}
          </div>

          {/* Notifications list */}
          <div className="max-h-96 overflow-y-auto">
            {allItems.length > 0 ? (
              <ul className="divide-y divide-zinc-800">
                {allItems.map((notification) => (
                  <li key={notification.id}>
                    <Link
                      to={notification.link || '#'}
                      onClick={() => {
                        if (notification.id !== 'messages') {
                          markAsRead(notification.id);
                        }
                        setIsOpen(false);
                      }}
                      className={`flex items-start gap-3 px-4 py-3 hover:bg-zinc-800 transition-colors ${
                        !notification.read ? 'bg-blue-500/5' : ''
                      }`}
                    >
                      <div className="p-2 bg-zinc-800 rounded-full flex-shrink-0">
                        {getIcon(notification.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm ${!notification.read ? 'font-semibold text-white' : 'text-zinc-300'}`}>
                          {notification.title}
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5 line-clamp-2">
                          {notification.message}
                        </p>
                        <p className="text-xs text-zinc-600 mt-1">
                          {formatRelativeTime(notification.createdAt)}
                        </p>
                      </div>
                      {!notification.read && notification.id !== 'messages' && (
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            markAsRead(notification.id);
                          }}
                          className="p-1 text-zinc-500 hover:text-zinc-300 transition-colors"
                          title="Mark as read"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="py-12 text-center">
                <Bell className="h-10 w-10 mx-auto text-zinc-700 mb-3" />
                <p className="text-sm text-zinc-500">No notifications</p>
                <p className="text-xs text-zinc-600 mt-1">You're all caught up!</p>
              </div>
            )}
          </div>

          {/* Footer */}
          {allItems.length > 0 && (
            <div className="px-4 py-2.5 border-t border-zinc-800 bg-zinc-900/50">
              <Link
                to="/settings/notifications"
                onClick={() => setIsOpen(false)}
                className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                Notification settings
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
