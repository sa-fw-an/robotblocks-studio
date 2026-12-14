import type { TemplateDefinition } from '@rbs/plugin-api';

/** Drums' templates. */
export const DRUMS_TEMPLATES: TemplateDefinition[] = [
  // Set drum shows with one whole note of rhythm inside.
  {
    name: 'set-drum',
    palette: 'drum',
    block: {
      name: 'drums.set-drum',
      inside: { do: [{ name: 'music.rhythm', slots: { count: 1, value: '1' } }] },
    },
    insteadOf: 'drums.set-drum',
  },
  // Map pitch to drum shows holding sol 4, as the old app's block did.
  {
    name: 'map-pitch-to-drum',
    palette: 'drum',
    block: {
      name: 'drums.map-pitch-to-drum',
      inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } }] },
    },
    insteadOf: 'drums.map-pitch-to-drum',
  },
  // "Note value drum", on the rhythm palette: a 1/4 note holding a drum.
  {
    name: 'note-drum',
    palette: 'music.rhythm',
    block: { name: 'music.note', inside: { do: [{ name: 'drums.play-drum' }] } },
  },
];
