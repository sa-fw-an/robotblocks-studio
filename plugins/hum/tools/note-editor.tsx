import type { ReactNode } from 'react';
import { Dropdown, Icon } from '@rbs/plugin-api';
import type { IconName, PluginApi } from '@rbs/plugin-api';
import type { TuneNote } from '../tune/snap-lengths';
import { lengthText } from '../tune/tune-blocks';
import {
  LONGEST_SIXTEENTHS,
  changeLength,
  deleteNote,
  joinNext,
  splitNote,
} from '../tune/tune-edits';
import { noteWords } from './tune-roll';

type EditorProps = {
  api: PluginApi;
  notes: readonly TuneNote[];
  selected: number;
  edit: (notes: TuneNote[]) => void;
  move: (semitones: number) => void;
};

const LENGTHS = Array.from({ length: LONGEST_SIXTEENTHS }, (_unused, index) => index + 1);

type ActionProps = { label: string; icon?: IconName; isDisabled?: boolean; act: () => void };

function EditButton({ label, icon, isDisabled = false, act }: ActionProps): ReactNode {
  return (
    <button type="button" disabled={isDisabled} onClick={act}>
      {icon !== undefined && <Icon name={icon} />}
      {label}
    </button>
  );
}

function LengthPicker({ api, notes, selected, edit }: EditorProps): ReactNode {
  const now = notes[selected]?.sixteenths ?? 0;
  // A note longer than a whole note keeps its own length on the list.
  const lengths = LENGTHS.includes(now) ? LENGTHS : [...LENGTHS, now];
  return (
    <Dropdown
      label={api.text.find('length')}
      options={lengths.map((sixteenths) => ({
        value: String(sixteenths),
        label: lengthText(sixteenths),
      }))}
      value={String(now)}
      onChange={(value) => {
        edit(changeLength(notes, selected, Number(value)));
      }}
    />
  );
}

// Split, join and delete: what changes how many notes there are.
function CountButtons({ api, notes, selected, edit }: EditorProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  return (
    <>
      <EditButton
        label={find('split')}
        isDisabled={(notes[selected]?.sixteenths ?? 0) < 2}
        act={() => {
          edit(splitNote(notes, selected));
        }}
      />
      <EditButton
        label={find('join')}
        isDisabled={selected === notes.length - 1}
        act={() => {
          edit(joinNext(notes, selected));
        }}
      />
      <EditButton
        label={find('delete')}
        icon="trash"
        act={() => {
          edit(deleteNote(notes, selected));
        }}
      />
    </>
  );
}

function KeyButtons({ api, notes, selected, move }: EditorProps): ReactNode {
  const isRest = notes[selected]?.semitone === undefined;
  const button = (name: 'lower' | 'higher', icon: IconName, semitones: number) => (
    <EditButton
      label={api.text.find(name)}
      icon={icon}
      isDisabled={isRest}
      act={() => {
        move(semitones);
      }}
    />
  );
  return (
    <>
      {button('lower', 'minus', -1)}
      {button('higher', 'plus', 1)}
    </>
  );
}

/** The buttons that fix the selected note: its key, its length, cutting it in two, joining it with the next, and deleting it. */
export function NoteEditor(props: EditorProps): ReactNode {
  const { api, notes, selected } = props;
  const note = notes[selected];
  if (note === undefined) return null;
  const title = api.text
    .find('selected')
    .replace('{number}', String(selected + 1))
    .replace('{count}', String(notes.length))
    .replace('{pitch}', noteWords(api, note));
  return (
    <div role="group" aria-label={title} className="hum-editor">
      <p className="hum-editor-title">{title}</p>
      <KeyButtons {...props} />
      <LengthPicker {...props} />
      <CountButtons {...props} />
    </div>
  );
}
