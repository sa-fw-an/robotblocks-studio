import { isList } from '@rbs/plugin-api';
import type { PlainValue, PluginApi, ThreadStatus } from '@rbs/plugin-api';
import type { MusicSettingsService } from '../music/services';
import type { SoundNamesService } from '../sound/services';

// Shown for a field with no value yet, like the last pitch before the first note.
const NO_VALUE = '–';
const MOST_DECIMALS = 2;

function numberText(number: number): string {
  return String(Math.round(number * 10 ** MOST_DECIMALS) / 10 ** MOST_DECIMALS);
}

function fractionText(top: number, bottom: number): string {
  return bottom === 1 ? numberText(top) : `${numberText(top)}/${numberText(bottom)}`;
}

// The Status tool knows no plugin's types, so it reads plain shapes: a fraction, a pitch, or any list of values.
/** A field's value as short text: `1/4` for a fraction (`4` for 4/1), `sol 4` for a pitch, the parts joined for anything else. */
export function valueText(value: PlainValue, yesNo: { yes: string; no: string }): string {
  if (value === null) return NO_VALUE;
  if (typeof value === 'number') return numberText(value);
  if (typeof value === 'boolean') return value ? yesNo.yes : yesNo.no;
  if (typeof value === 'string') return value;
  if (isList(value)) return value.map((item) => valueText(item, yesNo)).join(', ');
  const { top, bottom } = value;
  if (typeof top === 'number' && typeof bottom === 'number') {
    return fractionText(top, bottom);
  }
  const parts = Object.values(value).map((part) => valueText(part, yesNo));
  return parts.length === 0 ? NO_VALUE : parts.join(' ');
}

const INSTRUMENT_FIELD = 'music.instrument';

/** Music's fields as the project's settings start them, for a thread that has not set its own. None without music. */
export function startingFields(api: PluginApi): Record<string, PlainValue> {
  const starting = api.services.find<MusicSettingsService>('music.settings')?.startingMusic();
  if (starting === undefined) return {};
  return {
    'music.tempo': starting.tempo,
    'music.current-meter': starting.meter,
    'music.key': starting.key,
    [INSTRUMENT_FIELD]: starting.instrument,
  };
}

/** The value a thread plays with now: its own, else the one the project starts with. An instrument goes by its name. */
export function fieldValue(
  api: PluginApi,
  thread: ThreadStatus,
  field: string,
  starting: Record<string, PlainValue>,
): PlainValue | undefined {
  const own = thread.fields[field];
  const value = own === null ? (starting[field] ?? null) : own;
  if (field !== INSTRUMENT_FIELD || typeof value !== 'string') return value;
  return api.services.find<SoundNamesService>('sound.names')?.nameOf(value) ?? value;
}

// Only the Harmony row and the Oscilloscope read these, so the table leaves them out of its columns.
const HIDDEN_FIELDS = ['music.sounding', 'turtle.penColor'];

/** Every field any running thread shows, by full name like `music.tempo`, in the order they first appear, but those not made for the table. */
export function listFields(threads: readonly ThreadStatus[]): string[] {
  const fields = new Set<string>();
  for (const thread of threads) for (const field of Object.keys(thread.fields)) fields.add(field);
  return [...fields].filter((field) => !HIDDEN_FIELDS.includes(field));
}
