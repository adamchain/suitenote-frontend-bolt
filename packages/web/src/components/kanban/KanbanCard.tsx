import { Paperclip, ChatCircle, DotsThree } from '@phosphor-icons/react';

export interface KanbanCardData {
  id: string;
  title: string;
  description?: string;
  dueDate?: string;
  category?: string;
  assignees?: Array<{
    id: string;
    name: string;
    avatar?: string;
    initials?: string;
  }>;
  attachmentCount?: number;
  commentCount?: number;
}

interface KanbanCardProps {
  card: KanbanCardData;
  onClick?: () => void;
}

export default function KanbanCard({ card, onClick }: KanbanCardProps) {
  const formatDueDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const month = date.toLocaleString('en-US', { month: 'short' });
    const day = date.getDate();
    return `Until ${month.charAt(0).toUpperCase() + month.slice(1)} ${day}`;
  };

  return (
    <div
      className="bg-white rounded-lg border border-gray-200 p-3 hover:shadow-md transition-shadow cursor-pointer group"
      onClick={onClick}
    >
      {/* Header with title and menu */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <h4 className="text-sm font-medium text-gray-900 leading-tight">
          {card.title}
        </h4>
        <button
          className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          <DotsThree className="h-4 w-4 text-gray-500" weight="bold" />
        </button>
      </div>

      {/* Due date and category */}
      {(card.dueDate || card.category) && (
        <div className="flex items-center gap-2 mb-2 text-xs text-gray-500">
          {card.dueDate && <span>{formatDueDate(card.dueDate)}</span>}
          {card.dueDate && card.category && <span>•</span>}
          {card.category && <span>{card.category}</span>}
        </div>
      )}

      {/* Description */}
      {card.description && (
        <p className="text-xs text-gray-600 mb-3 line-clamp-2">
          {card.description}
        </p>
      )}

      {/* Footer with assignees and counts */}
      <div className="flex items-center justify-between">
        {/* Assignees */}
        <div className="flex items-center -space-x-2">
          {card.assignees?.slice(0, 3).map((assignee, index) => (
            <div
              key={assignee.id}
              className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-xs font-medium overflow-hidden"
              style={{
                backgroundColor: assignee.avatar ? 'transparent' : getAvatarColor(assignee.name),
                zIndex: 3 - index,
              }}
              title={assignee.name}
            >
              {assignee.avatar ? (
                <img src={assignee.avatar} alt={assignee.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-white">{assignee.initials || getInitials(assignee.name)}</span>
              )}
            </div>
          ))}
          {card.assignees && card.assignees.length > 3 && (
            <div
              className="w-7 h-7 rounded-full border-2 border-white bg-gray-200 flex items-center justify-center text-xs font-medium text-gray-600"
              style={{ zIndex: 0 }}
            >
              +{card.assignees.length - 3}
            </div>
          )}
        </div>

        {/* Attachment and comment counts */}
        <div className="flex items-center gap-3 text-xs text-gray-500">
          {card.attachmentCount !== undefined && card.attachmentCount > 0 && (
            <div className="flex items-center gap-1">
              <Paperclip className="h-3.5 w-3.5" />
              <span>{card.attachmentCount}</span>
            </div>
          )}
          {card.commentCount !== undefined && card.commentCount > 0 && (
            <div className="flex items-center gap-1">
              <ChatCircle className="h-3.5 w-3.5" />
              <span>{card.commentCount}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function getAvatarColor(name: string): string {
  const colors = [
    '#0078d4', // Outlook blue
    '#4f6bed', // Blue
    '#13a10e', // Green
    '#ff8c00', // Orange
    '#e74856', // Red
    '#0078d4', // Microsoft blue
    '#107c41', // Excel green
    '#038387', // Teal
  ];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
}
