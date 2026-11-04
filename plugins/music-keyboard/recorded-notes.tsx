import { useSyncExternalStore } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import { LONGEST_SIXTEENTHS, canSplit, changeLength, deleteNote, splitNote } from './note-edits';
import { noteValueText } from './recording';
import type { RecordedNote } from './recording';
import { keyText } from './tool-keys';
import type { NotesEdit } from './use-keyboard-notes';

const LIST_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 6,
  margin: 0,
  padding: 0,
  listStyle: 'none',
};
// Small rounded boxes, never pills (09 §8.3).
const NOTE_STYLE: CSSProperties = {
  display: 'grid',
  gap: 4,
  padding: '4px 8px',
  border: '1px solid var(--ui-border)',
  borderRadius: 'var(--rbs-radius-badge)',
  background: 'var(--ui-bg)',
};
const CONTROLS_STYLE: CSSProperties = { display: 'flex', gap: 4 };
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
    <select
      aria-label={label}
      value={note.sixteenths}
      onChange={(event) => {
        edit((notes) => changeLength(notes, index, Number(event.target.value)));
      }}
    >
      {lengths.map((sixteenths) => (
        <option key={sixteenths} value={sixteenths}>
          {noteValueText(sixteenths)}
        </option>
      ))}
    </select>
  );
}

/** One recorded note: its keys, its length to pick, and Split and Delete. */
function NoteItem(props: NoteProps): ReactNode {
  const { api, note, index, edit } = props;
  const words = (key: string) => api.text.find(key).replace('{number}', String(index + 1));
  return (
    <li style={NOTE_STYLE}>
      <span>{noteWords(api, note)}</span>
      <span style={CONTROLS_STYLE}>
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
  if (notes.length === 0) {
    return <p style={{ margin: 0, color: 'var(--ui-muted)' }}>{api.text.find('hint')}</p>;
  }
  return (
    <ol aria-label={api.text.find('recorded')} style={LIST_STYLE}>
      {notes.map((note, index) => (
        <NoteItem key={index} api={api} note={note} index={index} edit={edit} />
      ))}
    </ol>
  );
}
