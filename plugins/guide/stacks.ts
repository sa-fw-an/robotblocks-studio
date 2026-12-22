import type { TemplateBlock } from '@rbs/plugin-api';

/** A note of this length that plays these solfège names together, all in octave 4. */
export function noteBlock(value: string, ...names: string[]): TemplateBlock {
  const pitches = names.map((name) => ({
    name: 'music.pitch',
    slots: { pitch: { name, octave: 4 } },
  }));
  return { name: 'music.note', slots: { value }, inside: { do: pitches } };
}

/** A note of this length that plays one drum. */
export function drumBlock(value: string, drum: string): TemplateBlock {
  return {
    name: 'music.note',
    slots: { value },
    inside: { do: [{ name: 'drums.play-drum', slots: { drum } }] },
  };
}

/** A square: a line and a quarter turn, four times. */
export const SQUARE: TemplateBlock = {
  name: 'logic.repeat',
  slots: { times: 4 },
  inside: { do: [{ name: 'turtle.forward' }, { name: 'turtle.right' }] },
};
