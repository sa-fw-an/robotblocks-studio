import type { SoundService } from '../../../../plugins/sound/services';
import { addButton, addElement } from '../page-elements';
import type { Base } from '../start-base';
import words from './text/en.json';

const OCTAVES = ['2', '4', '6'];
// Copied from the sound plugin: importing it would load plugin code with this page, outside the catalog.
const MIDDLE_C_HZ = 261.63;
const MIDDLE_OCTAVE = 4;
const TRY_SECONDS = 0.5;
const TRY_VOLUME = 80;
const TRY_CHANNEL = 'try';

function addChoice(parent: HTMLElement, label: string, options: string[]): HTMLSelectElement {
  const labelElement = addElement(parent, 'label', label);
  const choice = addElement(labelElement, 'select');
  for (const option of options) addElement(choice, 'option', option);
  return choice;
}

// The sound plugin's own instruments have pitch; other plugins' sounds, like drums, are hits.
function playChoice(sound: SoundService, instrument: string, octave: number): void {
  const preview = { channel: TRY_CHANNEL, instrument, length: TRY_SECONDS, volume: TRY_VOLUME };
  if (!instrument.startsWith('sound.')) {
    sound.hitNow(preview);
    return;
  }
  sound.playNow({ ...preview, hz: MIDDLE_C_HZ * 2 ** (octave - MIDDLE_OCTAVE) });
}

/** Lets you play any instrument or drum, at C in octave 2, 4 or 6, to hear that each one sounds (12 §5). */
export function addTryASound(root: HTMLElement, base: Base): void {
  const sound = base.kernel.apiFor('sound').services.get<SoundService>('sound');
  const controls = addElement(root, 'p');
  const instrumentChoice = addChoice(controls, words.sound, sound.listInstruments());
  const octaveChoice = addChoice(controls, words.octave, OCTAVES);
  addButton(controls, words.trySound, () => {
    playChoice(sound, instrumentChoice.value, Number(octaveChoice.value));
  });
}
