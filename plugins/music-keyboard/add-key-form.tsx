import { useState } from 'react';
import type { ReactNode } from 'react';
import { Dropdown, ToolChoices } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import type { SoundService } from '../sound/services';
import { HIGHEST_OCTAVE, LOWEST_OCTAVE } from './key-layout';
import type { ToolKey } from './tool-keys';

const SEMITONES_PER_OCTAVE = 12;
const FIRST_HERTZ = 440;
const DRUM_START = 'drums.';
const STEPS_OF_OCTAVE = Array.from({ length: SEMITONES_PER_OCTAVE }, (_unused, step) => step);

type KeyKind = ToolKey['kind'];
type Choice = { kind: KeyKind; step: number; octave: number; hertz: number; drum: string };

// The drums the sound service knows, by their id, like `snare`; none when the drums plugin is off.
function listDrums(api: PluginApi): string[] {
  return api.services
    .get<SoundService>('sound')
    .listInstruments()
    .filter((name) => name.startsWith(DRUM_START))
    .map((name) => name.slice(DRUM_START.length));
}

function keyOf(choice: Choice): ToolKey {
  if (choice.kind === 'pitch') {
    return { kind: 'pitch', semitone: choice.octave * SEMITONES_PER_OCTAVE + choice.step };
  }
  if (choice.kind === 'hertz') return { kind: 'hertz', hertz: choice.hertz };
  return { kind: 'drum', drum: choice.drum };
}

type FieldsProps = { api: PluginApi; choice: Choice; change: (changed: Partial<Choice>) => void };

// The pitch name, without its octave, spelled for the project's key, then the octave as a number.
function PitchFields({ api, choice, change }: FieldsProps): ReactNode {
  const musicKey = api.services.get<MusicKeyService>('music.key');
  const nameOf = (step: number) => musicKey.pitchWordsInProjectKey(step).split(' ')[0] ?? '';
  const pitchLabel = api.text.find('addKey.pitch');
  return (
    <>
      <label className="rbs-tool-field">
        {pitchLabel}
        <Dropdown
          label={pitchLabel}
          options={STEPS_OF_OCTAVE.map((step) => ({ value: String(step), label: nameOf(step) }))}
          value={String(choice.step)}
          onChange={(value) => {
            change({ step: Number(value) });
          }}
        />
      </label>
      <label className="rbs-tool-field">
        {api.text.find('addKey.octave')}
        <input
          type="number"
          min={LOWEST_OCTAVE}
          max={HIGHEST_OCTAVE}
          value={choice.octave}
          onChange={(event) => {
            change({ octave: Number(event.target.value) });
          }}
        />
      </label>
    </>
  );
}

function OtherFields({ api, choice, change, drums }: FieldsProps & { drums: string[] }): ReactNode {
  if (choice.kind === 'hertz') {
    return (
      <label className="rbs-tool-field">
        {api.text.find('addKey.hertz')}
        <input
          type="number"
          min={1}
          value={choice.hertz}
          onChange={(event) => {
            change({ hertz: Number(event.target.value) });
          }}
        />
      </label>
    );
  }
  const drumLabel = api.text.find('addKey.drum');
  return (
    <label className="rbs-tool-field">
      {drumLabel}
      <Dropdown
        label={drumLabel}
        options={drums.map((drum) => ({ value: drum, label: drum }))}
        value={choice.drum}
        onChange={(drum) => {
          change({ drum });
        }}
      />
    </label>
  );
}

// A piano key's choice starts at do of the octave shown, a hertz key's at 440 Hz and a drum's at the first drum.
function firstChoice(octave: number, drums: readonly string[]): Choice {
  return { kind: 'pitch', step: 0, octave, hertz: FIRST_HERTZ, drum: drums[0] ?? '' };
}

// The kinds of key to add; Drum only when there are drums to pick from.
function KindChoices({
  api,
  choice,
  change,
  hasDrums,
}: FieldsProps & { hasDrums: boolean }): ReactNode {
  const kinds: KeyKind[] = hasDrums ? ['pitch', 'hertz', 'drum'] : ['pitch', 'hertz'];
  return (
    <ToolChoices
      label={api.text.find('addKey.kind')}
      choices={kinds.map((kind) => ({ value: kind, label: api.text.find(`addKey.kinds.${kind}`) }))}
      chosen={choice.kind}
      onChoose={(kind) => {
        change({ kind: kinds.find((known) => known === kind) ?? 'pitch' });
      }}
    />
  );
}

// A key is ready when its numbers make sense: a whole octave in range, or a frequency above 0.
function isReady(choice: Choice): boolean {
  if (choice.kind === 'pitch') {
    return (
      Number.isInteger(choice.octave) &&
      choice.octave >= LOWEST_OCTAVE &&
      choice.octave <= HIGHEST_OCTAVE
    );
  }
  return choice.kind === 'hertz' ? choice.hertz > 0 : choice.drum !== '';
}

/** Adds a key to the keyboard: a piano key, a key at a frequency, or a drum, like a block in the tool block's mouth would. */
export function AddKeyForm({
  api,
  octave,
  addKey,
}: {
  api: PluginApi;
  octave: number;
  addKey: (key: ToolKey) => void;
}): ReactNode {
  const [drums] = useState(() => listDrums(api));
  const [choice, setChoice] = useState(() => firstChoice(octave, drums));
  const change = (changed: Partial<Choice>) => {
    setChoice({ ...choice, ...changed });
  };
  return (
    <form
      className="rbs-tool-form music-keyboard-add-key"
      aria-label={api.text.find('addKey.title')}
      onSubmit={(event) => {
        event.preventDefault();
        addKey(keyOf(choice));
      }}
    >
      <KindChoices api={api} choice={choice} change={change} hasDrums={drums.length > 0} />
      {choice.kind === 'pitch' ? (
        <PitchFields api={api} choice={choice} change={change} />
      ) : (
        <OtherFields api={api} choice={choice} change={change} drums={drums} />
      )}
      <button type="submit" disabled={!isReady(choice)}>
        {api.text.find('addKey.add')}
      </button>
    </form>
  );
}
