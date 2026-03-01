import { useState } from 'react';
import { useLeadNotes, useAddLeadNote, useUpdateLeadNote } from '../../services/sales.api';
import { LoadingSpinner } from '../ui/LoadingSpinner';
import { formatRelativeTime, cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { Check, PaperPlaneTilt, Pencil, Star, X } from '@phosphor-icons/react';

interface LeadNotesProps {
  leadId: string;
}

export function LeadNotes({ leadId }: LeadNotesProps) {
  const [newNote, setNewNote] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const { data: notes, isLoading } = useLeadNotes(leadId);
  const addNoteMutation = useAddLeadNote();
  const updateNoteMutation = useUpdateLeadNote();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;

    try {
      await addNoteMutation.mutateAsync({ leadId, content: newNote.trim() });
      setNewNote('');
      toast.success('Note added');
    } catch (error) {
      toast.error('Failed to add note');
    }
  };

  const handleToggleStar = async (noteId: string, currentValue: boolean) => {
    try {
      await updateNoteMutation.mutateAsync({
        leadId,
        noteId,
        isStarred: !currentValue,
      });
    } catch (error) {
      toast.error('Failed to update note');
    }
  };

  const handleToggleComplete = async (noteId: string, currentValue: boolean) => {
    try {
      await updateNoteMutation.mutateAsync({
        leadId,
        noteId,
        isCompleted: !currentValue,
      });
    } catch (error) {
      toast.error('Failed to update note');
    }
  };

  const handleStartEdit = (noteId: string, content: string) => {
    setEditingNoteId(noteId);
    setEditContent(content);
  };

  const handleCancelEdit = () => {
    setEditingNoteId(null);
    setEditContent('');
  };

  const handleSaveEdit = async (noteId: string) => {
    if (!editContent.trim()) {
      toast.error('Note content cannot be empty');
      return;
    }

    try {
      await updateNoteMutation.mutateAsync({
        leadId,
        noteId,
        content: editContent.trim(),
      });
      setEditingNoteId(null);
      setEditContent('');
      toast.success('Note updated');
    } catch (error) {
      toast.error('Failed to update note');
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner />
      </div>
    );
  }

  // Sort notes: starred first, then by creation date
  const sortedNotes = notes ? [...notes].sort((a, b) => {
    if (a.isStarred && !b.isStarred) return -1;
    if (!a.isStarred && b.isStarred) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  }) : [];

  return (
    <div className="space-y-4">
      {/* Add Note Form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          placeholder="Add a note..."
          rows={3}
          className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 resize-none transition-colors"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!newNote.trim() || addNoteMutation.isPending}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <PaperPlaneTilt className="h-3.5 w-3.5" />
            {addNoteMutation.isPending ? 'Adding...' : 'Add Note'}
          </button>
        </div>
      </form>

      {/* Notes List */}
      {sortedNotes.length > 0 ? (
        <div className="space-y-3">
          {sortedNotes.map((note) => (
            <div
              key={note._id}
              className={cn(
                "rounded-xl p-3 border shadow-sm group",
                note.isStarred
                  ? "bg-[#eedc74] border-[#d4a21a]"
                  : "bg-[#eedc74] border-[#e6ab1f]"
              )}
            >
              {editingNoteId === note._id ? (
                <div className="space-y-3">
                  <textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    rows={3}
                    autoFocus
                    className="w-full px-3 py-2 rounded-lg bg-white/80 border border-black/20 text-black text-sm placeholder:text-black/50 focus:outline-none focus:border-black/40 resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/10 text-black/70 text-xs font-medium hover:bg-black/20 hover:text-black transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(note._id)}
                      disabled={updateNoteMutation.isPending}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black text-foreground text-xs font-medium hover:bg-black/80 transition-colors disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {updateNoteMutation.isPending ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Note content */}
                  <p
                    className={cn(
                      "text-sm whitespace-pre-wrap",
                      note.isCompleted ? "text-black/50 line-through" : "text-black"
                    )}
                  >
                    {note.content}
                  </p>
                  {/* Footer with author, time, and actions */}
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-black/10">
                    <div className="flex items-center gap-2 text-xs text-black/60">
                      <span>{note.author?.firstName} {note.author?.lastName}</span>
                      <span>·</span>
                      <span>{formatRelativeTime(note.createdAt)}</span>
                      {note.isStarred && (
                        <Star className="h-3 w-3 text-black" weight="fill" />
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => handleToggleStar(note._id, !!note.isStarred)}
                        className={cn(
                          "p-1.5 rounded-lg transition-colors",
                          note.isStarred
                            ? "text-black hover:bg-black/10"
                            : "text-black/50 hover:text-black hover:bg-black/10"
                        )}
                        title={note.isStarred ? "Unstar" : "Star"}
                      >
                        <Star className="h-3.5 w-3.5" weight={note.isStarred ? "fill" : "regular"} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(note._id, note.content)}
                        className="p-1.5 rounded-lg text-black/50 hover:text-black hover:bg-black/10 transition-colors"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleComplete(note._id, !!note.isCompleted)}
                        className={cn(
                          "p-1.5 rounded-lg transition-colors",
                          note.isCompleted
                            ? "text-green-700 hover:bg-black/10"
                            : "text-black/50 hover:text-green-700 hover:bg-black/10"
                        )}
                        title={note.isCompleted ? "Mark incomplete" : "Mark complete"}
                      >
                        <Check className="h-3.5 w-3.5" weight={note.isCompleted ? "bold" : "regular"} />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-8">
          <p className="text-sm text-muted-foreground">No notes yet</p>
          <p className="text-xs text-zinc-600 mt-1">Add a note to track progress or communicate with your team.</p>
        </div>
      )}
    </div>
  );
}
