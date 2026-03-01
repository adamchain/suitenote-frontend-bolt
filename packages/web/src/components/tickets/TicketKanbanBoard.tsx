import { useMemo } from 'react';
import { cn } from '../../lib/utils';
import TicketCard from './TicketCard';
import type { Ticket, KanbanBoard } from '../../services/tickets.api';
import type { TicketStatus } from '@standard/shared';
import { Ticket as TicketIcon, Plus } from '@phosphor-icons/react';

interface TicketKanbanBoardProps {
  board: KanbanBoard;
  onTicketClick: (ticket: Ticket) => void;
  onCreateTicket?: (status: TicketStatus) => void;
  selectedTicketId?: string;
}

const COLUMN_COLORS: Record<TicketStatus, string> = {
  open: 'border-t-red-500',
  in_progress: 'border-t-amber-500',
  waiting: 'border-t-blue-500',
  resolved: 'border-t-green-500',
  closed: 'border-t-gray-500',
};

export default function TicketKanbanBoard({
  board,
  onTicketClick,
  onCreateTicket,
  selectedTicketId,
}: TicketKanbanBoardProps) {
  return (
    <div className="flex gap-4 h-full overflow-x-auto pb-4">
      {board.columns.map((column) => (
        <div
          key={column.id}
          className={cn(
            'flex-shrink-0 w-72 bg-muted/30 rounded-lg border border-t-4',
            COLUMN_COLORS[column.id]
          )}
        >
          {/* Column Header */}
          <div className="p-3 border-b">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="font-medium text-sm">{column.title}</h3>
                <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">
                  {column.tickets.length}
                </span>
              </div>
              {onCreateTicket && column.id === 'open' && (
                <button
                  onClick={() => onCreateTicket(column.id)}
                  className="p-1 hover:bg-muted rounded transition-colors"
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Column Content */}
          <div className="p-2 space-y-2 overflow-y-auto max-h-[calc(100vh-280px)]">
            {column.tickets.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <TicketIcon className="h-8 w-8 mb-2 opacity-50" />
                <p className="text-xs">No tickets</p>
              </div>
            ) : (
              column.tickets.map((ticket) => (
                <TicketCard
                  key={ticket._id}
                  ticket={ticket}
                  onClick={() => onTicketClick(ticket)}
                  isSelected={ticket._id === selectedTicketId}
                />
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
