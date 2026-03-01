import { formatDistanceToNow } from 'date-fns';
import { cn } from '../../lib/utils';
import TicketStatusBadge from './TicketStatusBadge';
import TicketPriorityBadge from './TicketPriorityBadge';
import type { Ticket } from '../../services/tickets.api';
import { Clock, User, Tag, Warning } from '@phosphor-icons/react';

interface TicketCardProps {
  ticket: Ticket;
  onClick?: () => void;
  isSelected?: boolean;
}

export default function TicketCard({ ticket, onClick, isSelected }: TicketCardProps) {
  const isOverdue = ticket.slaDueAt && new Date(ticket.slaDueAt) < new Date() &&
    ticket.status !== 'resolved' && ticket.status !== 'closed';

  const requesterName = ticket.contact?.attributes
    ? `${ticket.contact.attributes.firstName || ''} ${ticket.contact.attributes.lastName || ''}`.trim()
    : ticket.requesterName || ticket.requesterEmail || 'Unknown';

  const assigneeName = ticket.assignedToUser
    ? `${ticket.assignedToUser.firstName} ${ticket.assignedToUser.lastName}`
    : null;

  return (
    <div
      onClick={onClick}
      className={cn(
        'p-3 border rounded-lg cursor-pointer transition-all hover:border-primary/50 hover:shadow-sm',
        isSelected ? 'border-primary bg-primary/5' : 'border-border bg-card',
        isOverdue && 'border-destructive/50'
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono text-muted-foreground">{ticket.ticketNumber}</span>
            {isOverdue && <Warning className="h-3.5 w-3.5 text-destructive" weight="fill" />}
          </div>
          <h4 className="font-medium text-sm line-clamp-2">{ticket.subject}</h4>
        </div>
        <TicketPriorityBadge priority={ticket.priority} />
      </div>

      {/* Description preview */}
      {ticket.description && (
        <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
          {ticket.description}
        </p>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          {/* Requester */}
          <div className="flex items-center gap-1">
            <User className="h-3 w-3" />
            <span className="truncate max-w-[100px]">{requesterName}</span>
          </div>

          {/* SLA Due */}
          {ticket.slaDueAt && (
            <div className={cn('flex items-center gap-1', isOverdue && 'text-destructive')}>
              <Clock className="h-3 w-3" />
              <span>{formatDistanceToNow(new Date(ticket.slaDueAt), { addSuffix: true })}</span>
            </div>
          )}
        </div>

        {/* Assignee */}
        {assigneeName && (
          <div className="flex items-center gap-1">
            <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-medium text-primary">
              {ticket.assignedToUser?.firstName?.[0]}{ticket.assignedToUser?.lastName?.[0]}
            </div>
          </div>
        )}
      </div>

      {/* Tags */}
      {ticket.tags && ticket.tags.length > 0 && (
        <div className="flex items-center gap-1 mt-2 flex-wrap">
          {ticket.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-secondary text-[10px]"
            >
              <Tag className="h-2.5 w-2.5" />
              {tag}
            </span>
          ))}
          {ticket.tags.length > 3 && (
            <span className="text-[10px] text-muted-foreground">+{ticket.tags.length - 3}</span>
          )}
        </div>
      )}
    </div>
  );
}
