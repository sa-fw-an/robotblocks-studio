import type { ReactNode } from 'react';
import type { GridRow } from '../grid';
import { SOLFEGE, splitPitchName } from '../pitches';
import type { Pitch } from '../pitches';
import { Choice, NumberBox } from './row-controls';

// v3's pitch wheel offers natural, sharp and flat, and octaves 1 to 8.
const SIGNS = [
  { sign: '', key: 'natural' },
  { sign: '#', key: 'sharp' },
  { sign: 'b', key: 'flat' },
];
const LOWEST_OCTAVE = 1;
const HIGHEST_OCTAVE = 8;
const LOWEST_HERTZ = 1;

type RowEditorProps = {
  row: GridRow;
  drums: readonly string[];
  words: (key: string) => string;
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

function PitchPicker(props: RowEditorProps & { pitch: Pitch }): ReactNode {
  const { pitch, words } = props;
  const parts = splitPitchName(pitch.name) ?? { name: 'sol', sign: '' };
  const pick = (name: string, sign: string, octave: number) => {
    props.onChange({ kind: 'pitch', pitch: { name: `${name}${sign}`, octave } });
  };
  return (
    <>
      <Choice
        label={words('pitchName')}
        value={parts.name}
        options={SOLFEGE.map((name) => ({ value: name, label: name }))}
        onPick={(name) => {
          pick(name, parts.sign, pitch.octave);
        }}
      />
      <Choice
        label={words('sign')}
        value={parts.sign}
        options={SIGNS.map(({ sign, key }) => ({ value: sign, label: words(key) }))}
        onPick={(sign) => {
          pick(parts.name, sign, pitch.octave);
        }}
      />
      <NumberBox
        label={words('octave')}
        start={pitch.octave}
        readNumber={readOctave}
        onPick={(octave) => {
          pick(parts.name, parts.sign, octave);
        }}
      />
    </>
  );
}

function DrumPicker(props: RowEditorProps & { drum: string }): ReactNode {
  const drums = props.drums.includes(props.drum) ? props.drums : [props.drum, ...props.drums];
  return (
    <Choice
      label={props.words('drumName')}
      value={props.drum}
      options={drums.map((drum) => ({ value: drum, label: drum }))}
      onPick={(drum) => {
        props.onChange({ kind: 'drum', drum });
      }}
    />
  );
}

/** The controls that change the picked row: its pitch and octave, its hertz, or its drum, like v3's row wheels. */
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
  return <DrumPicker {...props} drum={row.drum} />;
}
