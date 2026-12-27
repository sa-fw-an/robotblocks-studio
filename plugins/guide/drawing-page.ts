import type { HelpPageDefinition } from '@rbs/plugin-api';
import { SQUARE } from './stacks';

export const DRAWING_PAGE: HelpPageDefinition = {
  name: 'drawing',
  words: 'guide.drawing',
  parts: [
    { words: 'guide.drawing.move', example: SQUARE },
    {
      words: 'guide.drawing.pen',
      example: {
        name: 'logic.start',
        inside: {
          do: [
            { name: 'turtle.set-color', slots: { color: 70 } },
            { name: 'turtle.set-pen-size', slots: { size: 10 } },
            { name: 'turtle.forward' },
          ],
        },
      },
    },
    { words: 'guide.drawing.lift' },
    { words: 'guide.drawing.place', example: { name: 'turtle.set-xy', slots: { x: 100, y: 50 } } },
    { words: 'guide.drawing.fill', example: { name: 'turtle.fill', inside: { do: [SQUARE] } } },
    {
      words: 'guide.drawing.dance',
      example: {
        name: 'dance.when-note-plays',
        inside: {
          do: [
            { name: 'turtle.forward', slots: { steps: 50 } },
            { name: 'turtle.right', slots: { degrees: 30 } },
          ],
        },
      },
    },
    { words: 'guide.drawing.stage' },
  ],
};
