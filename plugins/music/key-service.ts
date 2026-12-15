import type { PluginApi, Project } from '@rbs/plugin-api';
import { modeOffsets } from './modes';
import { C4_SEMITONE, pitchFromSemitone } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { pitchToTextInStyle } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { SEMITONES_PER_OCTAVE, semitoneOfDegree, tonicStep } from './scales';
import type { Key } from './scales';
import type { MusicKeyService } from './services';
import { PITCH_NAMES_SETTING } from './settings';
import { defaultTuning } from './thread-state';

// The project's tuning, but in this key. With fixed do, a minor key spells its raised seventh,
// the leading note, by the seventh's letter, as harmonic minor does: C♯ in D minor, not D♭.
function tuningInKey(projectTuning: Tuning, key: Key): Tuning {
  const isLeadingNoteSpelled = key.mode === 'minor' && !projectTuning.isMovableDo;
  const offsets = modeOffsets(isLeadingNoteSpelled ? 'harmonic-minor' : key.mode);
  return { ...projectTuning, key, scale: { tonic: tonicStep(key), offsets } };
}

// Movable do never moves a letter, so letters are spelled as fixed do spells them.
function letterInProjectKey(api: PluginApi, semitones: number): PitchValue {
  const tuning = { ...defaultTuning(api.settings), isMovableDo: false };
  return pitchFromSemitone(semitones, 'letters', tuningInKey(tuning, tuning.key));
}

// The twelve names of octave 4 as a tool shows them: they change only when the spelling does.
function twelveNames(api: PluginApi): string {
  const octave = Array.from(
    { length: SEMITONES_PER_OCTAVE },
    (_unused, step) => C4_SEMITONE + step,
  );
  return octave.map((semitones) => pitchWords(api, semitones)).join(' ');
}

// Each tool row asks on every draw, so the names are worked out again only when the project or the pitch-names setting changes.
function makeSpellingNow(api: PluginApi): () => string {
  let last: { project: Project; style: string; names: string } | undefined;
  return () => {
    const project = api.program.read();
    const style = api.settings.read(PITCH_NAMES_SETTING);
    if (last?.project !== project || last.style !== style) {
      last = { project, style, names: twelveNames(api) };
    }
    return last.names;
  };
}

function pitchWords(api: PluginApi, semitones: number): string {
  // Solfège here is fixed do, as a tool hears it: B♭ is ti♭ with movable do on or off.
  const pitch = letterInProjectKey(api, semitones);
  return pitchToTextInStyle(pitch, api.settings.read(PITCH_NAMES_SETTING));
}

// A tool view can't hear messages itself, so music hears each project change and tells the open tools.
function listenToProjectChanges(api: PluginApi): MusicKeyService['listenToKeyChanges'] {
  const redraws = new Set<() => void>();
  api.messages.on('program.changed', () => {
    redraws.forEach((redraw) => {
      redraw();
    });
  });
  return (redraw) => {
    redraws.add(redraw);
    return () => redraws.delete(redraw);
  };
}

/** Makes the `music.key` service, which names the notes of the project's key for a tool's rows. */
export function makeKeyService(api: PluginApi): MusicKeyService {
  return {
    scaleNotes(count) {
      // A tool hears solfège as fixed do (`music.pitches`), so the notes are named in fixed do to sound in the key.
      const tuning = { ...defaultTuning(api.settings), isMovableDo: false };
      return Array.from({ length: count }, (_unused, degree) =>
        pitchFromSemitone(C4_SEMITONE + semitoneOfDegree(degree, tuning.scale), 'solfege', tuning),
      );
    },
    spellPitch(semitones, key) {
      return pitchFromSemitone(semitones, 'solfege', tuningInKey(defaultTuning(api.settings), key));
    },
    spellInProjectKey(semitones) {
      return letterInProjectKey(api, semitones);
    },
    pitchWordsInProjectKey(semitones) {
      return pitchWords(api, semitones);
    },
    listenToKeyChanges: listenToProjectChanges(api),
    spellingNow: makeSpellingNow(api),
  };
}
