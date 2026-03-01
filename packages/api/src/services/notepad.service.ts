import mongoose from 'mongoose';
import { UserNotepad, IUserNotepad, INoteFolder, INote } from '../models/schemas/userNotepad.schema';

// New folder/note structure
interface NotepadData {
  folders: INoteFolder[];
  notes: INote[];
}

const defaultFolder: INoteFolder = {
  id: 'default',
  name: 'Notes',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const defaultNotepad: NotepadData = {
  folders: [defaultFolder],
  notes: [],
};

class NotepadService {
  async getNotepad(userId: string, organizationId: string): Promise<NotepadData> {
    const notepad = await UserNotepad.findOne({
      userId: new mongoose.Types.ObjectId(userId),
      organizationId: new mongoose.Types.ObjectId(organizationId),
    });

    if (!notepad) {
      return defaultNotepad;
    }

    // Check if we need to migrate from legacy format
    if (notepad.tabs && notepad.tabs.length > 0 && (!notepad.folders || notepad.folders.length === 0)) {
      // Migrate legacy tabs to new folder/note structure
      const migratedNotes: INote[] = notepad.tabs.map(tab => ({
        id: tab.id,
        folderId: 'default',
        title: tab.label,
        content: notepad.content?.[tab.id] || '',
        plainText: notepad.content?.[tab.id] || '',
        attachments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));

      return {
        folders: [defaultFolder],
        notes: migratedNotes,
      };
    }

    return {
      folders: notepad.folders?.length > 0 ? notepad.folders : [defaultFolder],
      notes: notepad.notes || [],
    };
  }

  async saveNotepad(
    userId: string,
    organizationId: string,
    data: NotepadData
  ): Promise<IUserNotepad> {
    const notepad = await UserNotepad.findOneAndUpdate(
      {
        userId: new mongoose.Types.ObjectId(userId),
        organizationId: new mongoose.Types.ObjectId(organizationId),
      },
      {
        folders: data.folders,
        notes: data.notes,
        // Clear legacy fields when saving new format
        tabs: [],
        activeTabId: '',
        content: {},
      },
      { upsert: true, new: true }
    );

    return notepad;
  }
}

export const notepadService = new NotepadService();
