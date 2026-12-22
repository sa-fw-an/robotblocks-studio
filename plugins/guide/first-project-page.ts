import type { HelpPageDefinition } from '@rbs/plugin-api';
import { noteBlock, SQUARE } from './stacks';

export const FIRST_PROJECT_PAGE: HelpPageDefinition = {
  name: 'first-project',
  words: 'guide.firstProject',
  parts: [
    {
      words: 'guide.firstProject.square',
      isSteps: true,
      example: { name: 'logic.start', inside: { do: [SQUARE] } },
    },
    { words: 'guide.firstProject.change' },
    { words: 'guide.firstProject.sound', example: noteBlock('1/4', 'sol') },
    { words: 'guide.firstProject.undo' },
  ],
};
