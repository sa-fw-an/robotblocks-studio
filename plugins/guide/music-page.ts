import type { HelpPageDefinition } from '@rbs/plugin-api';
import { noteBlock } from './stacks';

export const MUSIC_PAGE: HelpPageDefinition = {
  name: 'music',
  words: 'guide.music',
  parts: [
    { words: 'guide.music.note', example: noteBlock('1/4', 'do') },
    {
      words: 'guide.music.tune',
      example: {
        name: 'logic.start',
        inside: {
          do: [
            noteBlock('1/4', 'do'),
            noteBlock('1/4', 're'),
            noteBlock('1/4', 'mi'),
            noteBlock('1/2', 'sol'),
          ],
        },
      },
    },
    {
      words: 'guide.music.length',
      example: {
        name: 'music.note',
        slots: { value: '1/4' },
        inside: { do: [{ name: 'music.rest' }] },
      },
    },
    { words: 'guide.music.chord', example: noteBlock('1/2', 'do', 'mi', 'sol') },
    { words: 'guide.music.speed', example: { name: 'music.set-tempo', slots: { bpm: 120 } } },
    {
      words: 'guide.music.instrument',
      example: {
        name: 'music.set-instrument',
        slots: { instrument: 'sound.flute' },
        inside: { do: [noteBlock('1/4', 'sol')] },
      },
    },
  ],
};
