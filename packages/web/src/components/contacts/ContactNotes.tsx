import { useState } from 'react';
import { useContactNotes, useAddContactNote } from '../../services/contacts.api';
import { Button } from '../ui/Button';
import { TextArea } from '../ui/Form';
import { LoadingSpinner } from '../ui/LoadingSpinner';
import { EmptyState } from '../ui/EmptyState';
import { formatRelativeTime } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { PaperPlaneTilt } from '@phosphor-icons/react';

interface ContactNotesProps {
  contactId: string;
}

export function ContactNotes({ contactId }: ContactNotesProps) {
  const [newNote, setNewNote] = useState('');
  const { data: notes, isLoading } = useContactNotes(contactId);
  const addNoteMutation = useAddContactNote();

  const handleAddNote = async () => {
    if (!newNote.trim()) return;

    try {
      await addNoteMutation.mutateAsync({
        contactId,
        content: newNote.trim(),
        isInternal: true,
      });
      setNewNote('');
      toast.success('Note added successfully');
    } catch (error) {
      toast.error('Failed to add note');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleAddNote();
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Add note form */}
      <div className="flex gap-3">
        <div className="flex-1">
          <TextArea
            placeholder="Add a note... (Cmd/Ctrl + Enter to send)"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
          />
        </div>
        <Button
          onClick={handleAddNote}
          isLoading={addNoteMutation.isPending}
          disabled={!newNote.trim()}
          className="self-end"
        >
          <PaperPlaneTilt className="h-4 w-4" />
        </Button>
      </div>

      {/* Notes list */}
      {!notes || notes.length === 0 ? (
        <EmptyState
          icon="file"
          title="No notes yet"
          description="Add notes to keep track of important information about this contact."
        />
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <div key={note._id} className="flex gap-3 p-3 bg-[#eedc74] border border-[#e6ab1f] rounded-xl shadow-sm">
              <div className="flex-shrink-0 h-8 w-8 rounded-full bg-black/10 flex items-center justify-center">
                <span className="text-xs font-semibold text-black">
                  N
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-semibold text-black">Note</span>
                  {note.isInternal && (
                    <span className="text-xs px-1.5 py-0.5 bg-black/10 text-black/70 rounded">
                      Internal
                    </span>
                  )}
                  <span className="text-xs text-black/60">
                    {formatRelativeTime(note.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-black whitespace-pre-wrap">{note.content}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
