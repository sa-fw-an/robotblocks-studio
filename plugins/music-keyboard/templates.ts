import type { TemplateBlock, TemplateDefinition } from '@rbs/plugin-api';

// Sol down to do, the highest first, as on a staff.
const DO_TO_SOL = ['sol', 'fa', 'mi', 're', 'do'];

// Every key from C5 down to C4, as letters so they sound the same with movable do on or off.
const CHROMATIC_KEYS = ['B', 'A#', 'A', 'G#', 'G', 'F#', 'F', 'E', 'D#', 'D', 'C#', 'C'];

function pitchBlock(name: string, octave: number): TemplateBlock {
  return { name: 'music.pitch', slots: { pitch: { name, octave } } };
}

/** The palette's Music keyboards: tempo 90, 4/4 and the keys do to sol, and one with all 13 keys from C4 to C5. */
export const KEYBOARD_TEMPLATES: TemplateDefinition[] = [
  {
    name: 'music-keyboard',
    palette: 'tools.tools',
    block: {
      name: 'music-keyboard.music-keyboard',
      inside: {
        do: [
          { name: 'music.set-tempo', slots: { bpm: 90, 'beat-value': '1/4' } },
          { name: 'music.set-meter', slots: { beats: 4, value: '1/4' } },
          ...DO_TO_SOL.map((name) => pitchBlock(name, 4)),
        ],
      },
    },
    insteadOf: 'music-keyboard.music-keyboard',
  },
  {
    name: 'chromatic-keyboard',
    palette: 'tools.tools',
    block: {
      name: 'music-keyboard.music-keyboard',
      inside: { do: [pitchBlock('C', 5), ...CHROMATIC_KEYS.map((name) => pitchBlock(name, 4))] },
    },
  },
];
