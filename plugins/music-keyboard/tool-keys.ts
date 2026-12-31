import type { PluginApi } from '@rbs/plugin-api';
import type { DrumsNamesService } from '../drums/services';
import type { MusicKeyService } from '../music/services';

/** A key of the Music Keyboard: a piano key by semitones above C0, a frequency in hertz, or a drum by its id like `snare`. */
export type ToolKey =
  | { kind: 'pitch'; semitone: number }
  | { kind: 'hertz'; hertz: number }
  | { kind: 'drum'; drum: string };

/** A name no other key has, for telling held keys apart. */
export function keyId(key: ToolKey): string {
  if (key.kind === 'pitch') return `pitch ${String(key.semitone)}`;
  if (key.kind === 'hertz') return `hertz ${String(key.hertz)}`;
  return `drum ${key.drum}`;
}

/** The piano key this many semitones above C0. */
export function pitchKey(semitone: number): ToolKey {
  return { kind: 'pitch', semitone };
}

/** The words for a key: the pitch spelled for the project's key, like `ti♭ 4` in F major, the hertz, like `440 Hz`, or the drum's name. */
export function keyText(api: PluginApi, key: ToolKey): string {
  if (key.kind === 'drum') return drumWords(api, key.drum);
  if (key.kind === 'hertz') return api.text.find('hertzKey').replace('{hertz}', String(key.hertz));
  return api.services.get<MusicKeyService>('music.key').pitchWordsInProjectKey(key.semitone);
}

// Drums are an optional need: a drum recorded before they were switched off shows its id.
/** The drum's name, as the drum blocks show it. */
export function drumWords(api: PluginApi, drum: string): string {
  return api.services.find<DrumsNamesService>('drums.names')?.nameOf(`drums.${drum}`) ?? drum;
}

/** What playing a key does: a press starts it, a release ends it. A MIDI keyboard's keys do the same as the on-screen keys. */
export type KeyHands = {
  pressKey: (key: ToolKey) => void;
  releaseKey: (key: ToolKey) => void;
};

/** The on-screen keys' hands: `tapKey` plays a key for one beat, for a press with no start and end. */
export type PlayingHands = KeyHands & { tapKey: (key: ToolKey) => void };
