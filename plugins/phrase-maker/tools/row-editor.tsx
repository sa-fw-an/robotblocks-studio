import type { ReactNode } from 'react';
import { Dropdown } from '@rbs/plugin-api';
import type { MusicKeyService } from '../../music/services';
import { DRAWING_COMMANDS, startingValues } from '../drawing-rows';
import type { DrawingValues } from '../drawing-rows';
import type { GridRow } from '../grid';
import type { Pitch, PitchServices } from '../pitches';
import { NumberBox } from './row-controls';

// The pitch picker offers the 12 pitches of one octave, and octaves 1 to 8.
const SEMITONES_PER_OCTAVE = 12;
const LOWEST_OCTAVE = 1;
const HIGHEST_OCTAVE = 8;
const LOWEST_HERTZ = 1;

type RowEditorProps = {
  row: GridRow;
  drums: readonly string[];
  music: PitchServices;
  words: (key: string) => string;
  nameRow: (row: GridRow) => string;
  onChange: (row: GridRow) => void;
};

function readOctave(typed: string): number | undefined {
  const octave = Number(typed);
  if (typed === '' || !Number.isInteger(octave)) return undefined;
  return octave >= LOWEST_OCTAVE && octave <= HIGHEST_OCTAVE ? octave : undefined;
}

function readHertz(typed: string): number | undefined {
  const hertz = Number(typed);
  return typed !== '' && hertz >= LOWEST_HERTZ ? hertz : undefined;
}

// The pitches written in this octave. C♭ is written an octave above the B it sounds as, and B♯
// an octave below the C, so the search reaches one semitone past each end of the octave.
function semitonesInOctave(key: MusicKeyService, octave: number): number[] {
  const lowest = octave * SEMITONES_PER_OCTAVE - 1;
  const candidates = Array.from(
    { length: SEMITONES_PER_OCTAVE + 2 },
    (_unused, step) => lowest + step,
  );
  return candidates.filter((semitones) => key.spellInProjectKey(semitones).octave === octave);
}

// A row is written as the grid names it: spelled for the project's key, so the editor, the grid
// and the saved blocks agree. A name music can't read stays first in the list, as typed.
function PitchPicker(props: RowEditorProps & { pitch: Pitch }): ReactNode {
  const { pitch, words } = props;
  const { pitches, key } = props.music;
  const semitones = pitches.semitonesOf(pitch);
  const octave = semitones === undefined ? pitch.octave : key.spellInProjectKey(semitones).octave;
  const write = (picked: number) => {
    props.onChange({ kind: 'pitch', pitch: key.spellInProjectKey(picked) });
  };
  const changeOctave = (picked: number) => {
    if (semitones !== undefined) write(semitones + SEMITONES_PER_OCTAVE * (picked - octave));
    else props.onChange({ kind: 'pitch', pitch: { name: pitch.name, octave: picked } });
  };
  const options = semitonesInOctave(key, octave).map((each) => ({
    value: String(each),
    label: key.pitchWordsInProjectKey(each),
  }));
  const typed = { value: '', label: `${pitch.name} ${String(pitch.octave)}` };
  return (
    <>
      <Dropdown
        label={words('pitch')}
        value={semitones === undefined ? '' : String(semitones)}
        options={semitones === undefined ? [typed, ...options] : options}
        onChange={(picked) => {
          write(Number(picked));
        }}
      />
      <NumberBox
        label={words('octave')}
        start={octave}
        readNumber={readOctave}
        onPick={changeOctave}
      />
    </>
  );
}

function DrumPicker(props: RowEditorProps & { drum: string }): ReactNode {
  const drums = props.drums.includes(props.drum) ? props.drums : [props.drum, ...props.drums];
  return (
    <Dropdown
      label={props.words('drumName')}
      value={props.drum}
      options={drums.map((drum) => ({ value: drum, label: props.nameRow({ kind: 'drum', drum }) }))}
      onChange={(drum) => {
        props.onChange({ kind: 'drum', drum });
      }}
    />
  );
}

function readAnyNumber(typed: string): number | undefined {
  const number = Number(typed);
  return typed !== '' && Number.isFinite(number) ? number : undefined;
}

// A new drawing starts from its own numbers; each number box is new with it, so it shows them.
function DrawingPicker(
  props: RowEditorProps & { command: string; values: DrawingValues },
): ReactNode {
  const { command, values, words } = props;
  const pick = (picked: string, pickedValues: DrawingValues) => {
    props.onChange({ kind: 'drawing', command: picked, values: pickedValues });
  };
  return (
    <>
      <Dropdown
        label={words('drawing')}
        value={command}
        options={DRAWING_COMMANDS.map((drawing) => ({
          value: drawing.command,
          label: words(`drawings.${drawing.command}`),
        }))}
        onChange={(picked) => {
          pick(picked, startingValues(picked) ?? {});
        }}
      />
      {Object.entries(values).map(([slot, value]) => (
        <NumberBox
          key={`${command}:${slot}`}
          label={words(`slots.${slot}`)}
          start={value}
          readNumber={readAnyNumber}
          onPick={(number) => {
            pick(command, { ...values, [slot]: number });
          }}
        />
      ))}
    </>
  );
}

/** The controls that change the picked row: its pitch and octave, its hertz, its drum or its drawing. */
export function RowEditor(props: RowEditorProps): ReactNode {
  const { row } = props;
  if (row.kind === 'pitch') return <PitchPicker {...props} pitch={row.pitch} />;
  if (row.kind === 'hertz') {
    return (
      <NumberBox
        label={props.words('hertzValue')}
        start={row.hertz}
        readNumber={readHertz}
        onPick={(hertz) => {
          props.onChange({ kind: 'hertz', hertz });
        }}
      />
    );
  }
  if (row.kind === 'drum') return <DrumPicker {...props} drum={row.drum} />;
  return <DrawingPicker {...props} command={row.command} values={row.values} />;
}
