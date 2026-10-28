import type { TemplateDefinition } from '@rbs/plugin-api';

/** Drums' templates, copied from v3's palette macros (`makeMacro` in mbv3/js/blocks/DrumBlocks.js and RhythmBlocks.js `note4`) (04 §11.2). */
export const DRUMS_TEMPLATES: TemplateDefinition[] = [
  // v3 shows set drum with one whole note of rhythm inside.
  {
    name: 'set-drum',
    palette: 'drum',
    block: {
      name: 'drums.set-drum',
      inside: { do: [{ name: 'music.rhythm', slots: { count: 1, value: '1' } }] },
    },
    insteadOf: 'drums.set-drum',
  },
  // v3's "note value drum", on its rhythm palette: a 1/4 note holding a drum.
  {
    name: 'note-drum',
    palette: 'music.rhythm',
    block: { name: 'music.note', inside: { do: [{ name: 'drums.play-drum' }] } },
  },
];
