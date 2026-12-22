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
import type { Replace } from './use-replace-note';
import type { NotesEdit } from './use-keyboard-notes';

const LENGTHS = Array.from({ length: LONGEST_SIXTEENTHS }, (_unused, index) => index + 1);

type NoteProps = {
  api: PluginApi;
  note: RecordedNote;
  index: number;
  edit: (change: NotesEdit) => void;
  replace: Replace;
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

// The note's own words, like "Split note 2 in two".
function wordsFor({ api, index }: Pick<NoteProps, 'api' | 'index'>, key: string): string {
  return api.text.find(key).replace('{number}', String(index + 1));
}

type NoteButtonProps = NoteProps & { name: string; label: string; change: NotesEdit };

function NoteButton({ api, name, label, change, edit, ...props }: NoteButtonProps): ReactNode {
  return (
    <button
      type="button"
      aria-label={wordsFor({ api, index: props.index }, label)}
      disabled={name === 'split' && !canSplit(props.note)}
      onClick={() => {
        edit(change);
      }}
    >
      {api.text.find(name)}
    </button>
  );
}

// The note's keys. Pressing them lets the next key or chord played take their place.
function NoteKeys(props: NoteProps): ReactNode {
  const { api, note, index, replace } = props;
  const words = noteWords(api, note);
  return (
    <button
      type="button"
      className="music-keyboard-note-keys"
      aria-label={`${words}, ${wordsFor(props, 'changeKeys')}`}
      aria-pressed={replace.index === index}
      onClick={() => {
        replace.toggle(index);
      }}
    >
      {words}
    </button>
  );
}

/** One recorded note: its keys, its length to pick, and Split, Add (a copy after it) and Delete. */
function NoteItem(props: NoteProps): ReactNode {
  const { index } = props;
  return (
    <li className="music-keyboard-note">
      <span>
        <NoteKeys {...props} />
      </span>
      <span className="music-keyboard-note-controls">
        <LengthPicker {...props} label={wordsFor(props, 'noteLength')} />
        <NoteButton
          {...props}
          name="split"
          label="splitNote"
          change={(notes) => splitNote(notes, index)}
        />
        <NoteButton
          {...props}
          name="add"
          label="addNoteAfter"
          change={(notes) => addCopyAfter(notes, index)}
        />
        <NoteButton
          {...props}
          name="delete"
          label="deleteNote"
          change={(notes) => deleteNote(notes, index)}
        />
      </span>
    </li>
  );
}

/** The notes recorded so far, each with its keys (or a rest) and its length, which can be changed, split or deleted. */
export function RecordedNotes(props: {
  api: PluginApi;
  notes: readonly RecordedNote[];
  edit: (change: NotesEdit) => void;
  replace: Replace;
}): ReactNode {
  const { api, notes, edit, replace } = props;
  // The recorded notes are named again as soon as the project's key changes.
  const musicKey = api.services.get<MusicKeyService>('music.key');
  useSyncExternalStore(musicKey.listenToKeyChanges, musicKey.spellingNow);
  // With nothing recorded yet, the status line says how to start.
  if (notes.length === 0) return null;
  return (
    <ol aria-label={api.text.find('recorded')} className="music-keyboard-notes">
      {notes.map((note, index) => (
        <NoteItem key={index} {...{ api, note, index, edit, replace }} />
      ))}
    </ol>
  );
}
