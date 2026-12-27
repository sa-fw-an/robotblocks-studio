import type { HelpPageDefinition } from '@rbs/plugin-api';

export const BLOCKS_PAGE: HelpPageDefinition = {
  name: 'blocks',
  words: 'guide.blocks',
  parts: [
    { words: 'guide.blocks.find' },
    { words: 'guide.blocks.snap' },
    {
      words: 'guide.blocks.mouth',
      example: {
        name: 'logic.repeat',
        slots: { times: 3 },
        inside: { do: [{ name: 'logic.print', slots: { value: 'hello' } }] },
      },
    },
    {
      words: 'guide.blocks.value',
      example: {
        name: 'turtle.forward',
        plugged: { steps: { name: 'logic.random', slots: { from: 20, to: 100 } } },
      },
    },
    { words: 'guide.blocks.start' },
    { words: 'guide.blocks.playFrom' },
    { words: 'guide.blocks.delete' },
    { words: 'guide.blocks.help' },
  ],
};
