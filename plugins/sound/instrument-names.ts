import type { PlainValue, PluginApi } from '@rbs/plugin-api';
import { BUILT_IN_INSTRUMENTS } from './instruments';
import type { SoundNamesService } from './services';

const OWN_PREFIX = 'sound.';

const PROGRAMS = BUILT_IN_INSTRUMENTS.map(({ name, midi }) => ({
  instrument: `${OWN_PREFIX}${name}`,
  midi,
}));

/** The slot shows the short name of the sound plugin's own instruments: `sound.piano` shows as `piano`. */
export function instrumentToText(value: PlainValue): string {
  if (typeof value !== 'string') return '';
  return value.startsWith(OWN_PREFIX) ? value.slice(OWN_PREFIX.length) : value;
}

/** Reads typed text as a full instrument name: `piano` or `Sound.Piano` both give `sound.piano`. */
export function instrumentFromText(text: string): string | undefined {
  const name = text.trim().toLowerCase().replaceAll(' ', '-');
  if (name === '') return undefined;
  return name.includes('.') ? name : `${OWN_PREFIX}${name}`;
}

// Other plugins' words can't be looked up, so their instruments show by full name.
/** An instrument's words in the language shown, as the instrument picker shows them. */
export function instrumentWord(api: PluginApi, instrument: string): string {
  const text = instrumentToText(instrument);
  return text === instrument ? instrument : api.text.find(`instruments.${text}`);
}

/** The `sound.names` service, which finds its words in the language shown each time it is asked. */
export function makeNamesService(api: PluginApi): SoundNamesService {
  return { nameOf: (instrument) => instrumentWord(api, instrument), listPrograms: () => PROGRAMS };
}
