import { Plus } from '@phosphor-icons/react';
import KanbanCard, { type KanbanCardData } from './KanbanCard';

export interface KanbanColumnData {
  id: string;
  title: string;
  cards: KanbanCardData[];
}

interface KanbanColumnProps {
  column: KanbanColumnData;
  onAddCard?: () => void;
  onCardClick?: (card: KanbanCardData) => void;
}

export default function KanbanColumn({ column, onAddCard, onCardClick }: KanbanColumnProps) {
  return (
    <div className="flex flex-col min-w-[280px] max-w-[280px] bg-muted/50 rounded-lg">
      {/* Column header */}
      <div className="px-3 py-3">
        <h3 className="text-sm font-semibold text-foreground">{column.title}</h3>
      </div>

      {/* Add card button */}
      <div className="px-2 pb-2">
        <button
          onClick={onAddCard}
          className="w-full flex items-center justify-center gap-1 py-2 border-2 border-dashed border-border rounded-lg text-sm text-muted-foreground hover:border-primary/50 hover:text-foreground hover:bg-accent transition-colors"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Cards */}
      <div className="flex-1 px-2 pb-2 space-y-2 overflow-y-auto max-h-[calc(100vh-280px)]">
        {column.cards.map((card) => (
          <KanbanCard
            key={card.id}
            card={card}
            onClick={() => onCardClick?.(card)}
          />
        ))}
      </div>
    </div>
  );
}
