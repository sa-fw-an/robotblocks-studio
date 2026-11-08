import type { SlotTypeDefinition, ValueTypeDefinition } from '@rbs/plugin-api';
import { pitchValueToText, readTypedPitch } from '../pitch-value';
import { PitchWheel } from './pitch-wheel';

/** The `music.pitch` value type: a named pitch, like `sol 4`. */
export const pitchValueType: ValueTypeDefinition = {
  name: 'pitch',
  toText: pitchValueToText,
};

/** The `music.pitch` slot type, with the pitch wheel. */
export const pitchSlotType: SlotTypeDefinition = {
  name: 'pitch',
  holds: 'music.pitch',
  toText: pitchValueToText,
  fromText: readTypedPitch,
  picker: PitchWheel,
};
