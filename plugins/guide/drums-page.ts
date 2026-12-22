import type { HelpPageDefinition } from '@rbs/plugin-api';
import { drumBlock } from './stacks';

export const DRUMS_PAGE: HelpPageDefinition = {
  name: 'drums',
  words: 'guide.drums',
  parts: [
    { words: 'guide.drums.one', example: drumBlock('1/4', 'kick') },
    {
      words: 'guide.drums.pattern',
      example: {
        name: 'logic.start',
        inside: {
          do: [
            {
              name: 'logic.forever',
              inside: { do: [drumBlock('1/4', 'kick'), drumBlock('1/4', 'snare')] },
            },
          ],
        },
      },
    },
    {
      words: 'guide.drums.together',
      example: {
        name: 'logic.start',
        inside: {
          do: [
            {
              name: 'logic.repeat',
              slots: { times: 8 },
              inside: { do: [drumBlock('1/8', 'hi-hat')] },
            },
          ],
        },
      },
    },
  ],
};
