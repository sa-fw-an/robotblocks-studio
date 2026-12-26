import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService } from '../../music/services';
import type { TuneNote } from '../tune/snap-lengths';
import { lengthText } from '../tune/tune-blocks';

type RollProps = {
  api: PluginApi;
  notes: readonly TuneNote[];
  selected: number;
  playing: number | undefined;
  select: (index: number) => void;
  // Moves the selected note by this many semitones, and deletes it: the arrow and Delete keys.
  move: (semitones: number) => void;
  remove: () => void;
};

type BoxProps = RollProps & { note: TuneNote; index: number; place: CSSProperties | undefined };

const KEYS_PER_OCTAVE = 12;

/** The words for a note: its pitch as the project's key spells it, or "rest". */
export function noteWords(api: PluginApi, note: TuneNote): string {
  if (note.semitone === undefined) return api.text.find('rest');
  return api.services.get<MusicKeyService>('music.key').pitchWordsInProjectKey(note.semitone);
}

// What a key does in the roll. Shift makes the up and down arrows move a whole octave.
function actOf(event: KeyboardEvent, props: RollProps): (() => void) | undefined {
  const { notes, selected, select, move, remove } = props;
  const last = notes.length - 1;
  const semitones = event.shiftKey ? KEYS_PER_OCTAVE : 1;
  const picks: Record<string, number> = {
    ArrowLeft: Math.max(0, selected - 1),
    ArrowRight: Math.min(last, selected + 1),
    Home: 0,
    End: last,
  };
  const pick = picks[event.key];
  if (pick !== undefined)
    return () => {
      select(pick);
    };
  if (event.key === 'ArrowUp')
    return () => {
      move(semitones);
    };
  if (event.key === 'ArrowDown')
    return () => {
      move(-semitones);
    };
  return event.key === 'Delete' || event.key === 'Backspace' ? remove : undefined;
}

function hearRollKey(event: KeyboardEvent, props: RollProps): boolean {
  const act = actOf(event, props);
  if (act === undefined) return false;
  // Without this the arrows would also scroll the tune, and Delete would reach the workspace.
  event.preventDefault();
  event.stopPropagation();
  act();
  return true;
}

// The note that sounds is kept in sight. After a key press the focus goes to the note picked now, which may be a new one.
function useFollow({ notes, selected, playing }: RollProps) {
  const roll = useRef<HTMLDivElement>(null);
  const isKeyPressed = useRef(false);
  const noteAt = (index: number) =>
    roll.current?.querySelector<HTMLElement>(`[data-note="${String(index)}"]`);
  useEffect(() => {
    if (isKeyPressed.current) noteAt(selected)?.focus();
    isKeyPressed.current = false;
  }, [selected, notes]);
  useEffect(() => {
    if (playing === undefined) return;
    noteAt(playing)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [playing]);
  return { roll, isKeyPressed };
}

// Where a note's box goes: its start and length in sixteenth notes, and how many keys below the highest note.
function placesOf(notes: readonly TuneNote[]): CSSProperties[] {
  const { highest, span } = keySpan(notes);
  let start = 0;
  return notes.map(({ semitone, sixteenths }) => {
    const belowTop = semitone === undefined ? span / 2 : highest - semitone;
    const place = { '--hum-start': start, '--hum-length': sixteenths, '--hum-below': belowTop };
    start += sixteenths;
    return place as CSSProperties; // React's type knows no CSS variables.
  });
}

// The highest key of the tune, and how many keys it spans.
function keySpan(notes: readonly TuneNote[]): { highest: number; span: number } {
  const keys = notes.flatMap(({ semitone }) => (semitone === undefined ? [] : [semitone]));
  if (keys.length === 0) return { highest: 0, span: 0 };
  const highest = Math.max(...keys);
  return { highest, span: highest - Math.min(...keys) };
}

function NoteBox({ api, note, index, place, ...props }: BoxProps): ReactNode {
  const words = noteWords(api, note);
  const label = api.text
    .find('note')
    .replace('{number}', String(index + 1))
    .replace('{pitch}', words)
    .replace('{length}', lengthText(note.sixteenths));
  return (
    <button
      type="button"
      className="hum-note"
      style={place}
      data-note={index}
      data-rest={note.semitone === undefined || undefined}
      data-playing={index === props.playing || undefined}
      aria-pressed={index === props.selected}
      aria-label={label}
      // The roll is one Tab stop; the arrow keys reach the other notes.
      tabIndex={index === props.selected ? 0 : -1}
      onClick={() => {
        props.select(index);
      }}
    >
      {words}
    </button>
  );
}

/** The tune as boxes, from left to right: the wider a box the longer its note, the higher the box the higher the note. */
export function TuneRoll(props: RollProps): ReactNode {
  const { api, notes } = props;
  const { roll, isKeyPressed } = useFollow(props);
  // The notes are named again as soon as the project's key changes.
  const musicKey = api.services.get<MusicKeyService>('music.key');
  useSyncExternalStore(musicKey.listenToKeyChanges, musicKey.spellingNow);
  const places = placesOf(notes);
  const length = notes.reduce((sum, { sixteenths }) => sum + sixteenths, 0);
  const size = { '--hum-length': length, '--hum-span': keySpan(notes).span } as CSSProperties; // The same.
  // Time goes from left to right in every language, so the roll is never mirrored.
  return (
    <div
      ref={roll}
      dir="ltr"
      role="group"
      aria-label={api.text.find('notes')}
      className="hum-roll"
      onKeyDown={(event) => {
        isKeyPressed.current = hearRollKey(event, props);
      }}
    >
      <div className="hum-roll-inner" style={size}>
        {notes.map((note, index) => (
          <NoteBox key={index} {...props} note={note} index={index} place={places[index]} />
        ))}
      </div>
    </div>
  );
}
