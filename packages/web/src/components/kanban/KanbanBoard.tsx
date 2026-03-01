import KanbanColumn, { type KanbanColumnData } from './KanbanColumn';
import type { KanbanCardData } from './KanbanCard';

interface KanbanBoardProps {
  columns: KanbanColumnData[];
  onAddCard?: (columnId: string) => void;
  onCardClick?: (card: KanbanCardData, columnId: string) => void;
}

export default function KanbanBoard({ columns, onAddCard, onCardClick }: KanbanBoardProps) {
  return (
    <div className="flex gap-4 p-4 overflow-x-auto h-full">
      {columns.map((column) => (
        <KanbanColumn
          key={column.id}
          column={column}
          onAddCard={() => onAddCard?.(column.id)}
          onCardClick={(card) => onCardClick?.(card, column.id)}
        />
      ))}
    </div>
  );
}
