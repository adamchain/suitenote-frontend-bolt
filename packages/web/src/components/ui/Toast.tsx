import { useEffect, useState } from 'react';
import { cn } from '../../lib/utils';
import { useNotificationStore, type Notification } from '../../stores/notificationStore';
import { CheckCircle, Info, Warning, X, XCircle } from '@phosphor-icons/react';

export function ToastContainer() {
  const notifications = useNotificationStore((state) => state.notifications);

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3 w-96">
      {notifications.map((notification) => (
        <Toast key={notification.id} notification={notification} />
      ))}
    </div>
  );
}

function Toast({ notification }: { notification: Notification }) {
  const removeNotification = useNotificationStore((state) => state.removeNotification);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if (notification.duration && notification.duration > 0) {
      const timer = setTimeout(() => {
        setIsExiting(true);
        setTimeout(() => removeNotification(notification.id), 200);
      }, notification.duration);
      return () => clearTimeout(timer);
    }
  }, [notification.id, notification.duration, removeNotification]);

  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => removeNotification(notification.id), 200);
  };

  const iconMap = {
    success: CheckCircle,
    error: XCircle,
    warning: Warning,
    info: Info,
  };

  const colorMap = {
    success: 'bg-white border-l-4 border-l-green-500 border-gray-300',
    error: 'bg-white border-l-4 border-l-red-500 border-gray-300',
    warning: 'bg-white border-l-4 border-l-amber-500 border-gray-300',
    info: 'bg-white border-l-4 border-l-primary-500 border-gray-300',
  };

  const iconColorMap = {
    success: 'text-green-500',
    error: 'text-red-500',
    warning: 'text-amber-500',
    info: 'text-primary-500',
  };

  const Icon = iconMap[notification.type];

  return (
    <div
      className={cn(
        'flex items-start gap-3 p-4 rounded-lg border shadow-xl transition-all duration-200',
        colorMap[notification.type],
        isExiting ? 'opacity-0 translate-x-4' : 'opacity-100 translate-x-0 animate-in slide-in-from-right-5'
      )}
      role="alert"
    >
      <Icon className={cn('h-5 w-5 flex-shrink-0 mt-0.5', iconColorMap[notification.type])} />
      <div className="flex-1 min-w-0">
        {notification.title && (
          <p className="font-medium text-gray-900">{notification.title}</p>
        )}
        <p className={cn('text-gray-700', notification.title && 'mt-0.5')}>{notification.message}</p>
      </div>
      <button
        onClick={handleClose}
        className="flex-shrink-0 p-1 rounded hover:bg-gray-100 transition-colors text-gray-400 hover:text-gray-600"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
