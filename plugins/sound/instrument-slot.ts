import type { SlotTypeDefinition } from '@rbs/plugin-api';
import { instrumentFromText, instrumentToText } from './instrument-names';
import { InstrumentPicker } from './instrument-picker';

/** `sound.instrument`: an instrument by full name. Unknown names fall back to a simple synth (11 §5.4). */
export const instrumentSlot: SlotTypeDefinition = {
  name: 'instrument',
  holds: 'text',
  toText: instrumentToText,
  fromText: instrumentFromText,
  picker: InstrumentPicker,
};
