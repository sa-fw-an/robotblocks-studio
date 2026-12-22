import type { HelpPageDefinition } from '@rbs/plugin-api';
import { SQUARE } from './stacks';

export const ACTIONS_PAGE: HelpPageDefinition = {
  name: 'actions',
  words: 'guide.actions',
  parts: [
    {
      words: 'guide.actions.make',
      example: { name: 'logic.action', slots: { name: 'square' }, inside: { do: [SQUARE] } },
    },
    {
      words: 'guide.actions.use',
      example: {
        name: 'logic.start',
        inside: {
          do: [
            { name: 'logic.do', slots: { name: 'square' } },
            { name: 'turtle.right', slots: { degrees: 45 } },
            { name: 'logic.do', slots: { name: 'square' } },
          ],
        },
      },
    },
    {
      words: 'guide.actions.box',
      example: {
        name: 'logic.start',
        inside: {
          do: [
            { name: 'logic.set', slots: { name: 'side', value: 10 } },
            {
              name: 'logic.repeat',
              slots: { times: 12 },
              inside: {
                do: [
                  {
                    name: 'turtle.forward',
                    plugged: { steps: { name: 'logic.get', slots: { name: 'side' } } },
                  },
                  { name: 'turtle.right' },
                  { name: 'logic.change-by', slots: { name: 'side', by: 10 } },
                ],
              },
            },
          ],
        },
      },
    },
  ],
};
