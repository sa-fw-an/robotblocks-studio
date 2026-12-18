import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Dropdown } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import {
  LONGEST_SIXTEENTHS,
  addCopyAfter,
  canSplit,
  changeLength,
  deleteNote,
  splitNote,
} from './note-edits';
import { noteValueText } from './recording';
import type { RecordedNote } from './recording';
import { keyText } from './tool-keys';
import type { NotesEdit } from './use-keyboard-notes';

const LENGTHS = Array.from({ length: LONGEST_SIXTEENTHS }, (_unused, index) => index + 1);

type NoteProps = {
  api: PluginApi;
  note: RecordedNote;
  index: number;
  edit: (change: NotesEdit) => void;
};

function noteWords(api: PluginApi, note: RecordedNote): string {
  if (note.keys.length === 0) return api.text.find('rest');
  const hertzWords = api.text.find('hertzKey');
  const musicKey = api.services.get<MusicKeyService>('music.key');
  return note.keys.map((key) => keyText(key, hertzWords, musicKey)).join(' + ');
}

/** A note's length, picked from 1/16 to a whole note. */
function LengthPicker({ note, index, edit, label }: NoteProps & { label: string }): ReactNode {
  // A note held longer than a whole note keeps its own length on the list.
  const lengths = note.sixteenths > LONGEST_SIXTEENTHS ? [...LENGTHS, note.sixteenths] : LENGTHS;
  return (
    <Dropdown
      label={label}
      options={lengths.map((sixteenths) => ({
        value: String(sixteenths),
        label: noteValueText(sixteenths),
      }))}
      value={String(note.sixteenths)}
      onChange={(value) => {
        edit((notes) => changeLength(notes, index, Number(value)));
      }}
    />
  );
}

/** One recorded note: its keys, its length to pick, and Split, Add (a copy after it) and Delete. */
function NoteItem(props: NoteProps): ReactNode {
  const { api, note, index, edit } = props;
  const words = (key: string) => api.text.find(key).replace('{number}', String(index + 1));
  return (
    <li className="music-keyboard-note">
      <span>{noteWords(api, note)}</span>
      <span className="music-keyboard-note-controls">
        <LengthPicker {...props} label={words('noteLength')} />
        <button
          type="button"
          aria-label={words('splitNote')}
          disabled={!canSplit(note)}
          onClick={() => {
            edit((notes) => splitNote(notes, index));
          }}
        >
          {api.text.find('split')}
        </button>
        <button
          type="button"
          aria-label={words('addNoteAfter')}
          onClick={() => {
            edit((notes) => addCopyAfter(notes, index));
          }}
        >
          {api.text.find('add')}
        </button>
        <button
          type="button"
          aria-label={words('deleteNote')}
          onClick={() => {
            edit((notes) => deleteNote(notes, index));
          }}
        >
          {api.text.find('delete')}
        </button>
      </span>
    </li>
  );
}

/** The notes recorded so far, each with its keys (or a rest) and its length, which can be changed, split or deleted. */
export function RecordedNotes(props: {
  api: PluginApi;
  notes: readonly RecordedNote[];
  edit: (change: NotesEdit) => void;
}): ReactNode {
  const { api, notes, edit } = props;
  // The recorded notes are named again as soon as the project's key changes.
  const musicKey = api.services.get<MusicKeyService>('music.key');
  useSyncExternalStore(musicKey.listenToKeyChanges, musicKey.spellingNow);
  // With nothing recorded yet, the status line says how to start.
  if (notes.length === 0) return null;
  return (
    <ol aria-label={api.text.find('recorded')} className="music-keyboard-notes">
      {notes.map((note, index) => (
        <NoteItem key={index} api={api} note={note} index={index} edit={edit} />
      ))}
    </ol>
  );
}
