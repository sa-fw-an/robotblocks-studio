import type { HelpPageDefinition } from '@rbs/plugin-api';

// The pages on the window itself: words only, with no blocks to try.
export const TOOLS_PAGE: HelpPageDefinition = {
  name: 'tools',
  words: 'guide.tools',
  parts: [
    { words: 'guide.tools.open' },
    { words: 'guide.tools.make' },
    { words: 'guide.tools.arrange' },
    { words: 'guide.tools.perform' },
    { words: 'guide.tools.see' },
    { words: 'guide.tools.lessons' },
  ],
};

export const SAVING_PAGE: HelpPageDefinition = {
  name: 'saving',
  words: 'guide.saving',
  parts: [
    { words: 'guide.saving.itself' },
    { words: 'guide.saving.open' },
    { words: 'guide.saving.replace' },
    { words: 'guide.saving.file', isSteps: true },
    { words: 'guide.saving.back' },
    { words: 'guide.saving.share' },
    { words: 'guide.saving.offline' },
  ],
};

export const PHONE_PAGE: HelpPageDefinition = {
  name: 'phone',
  words: 'guide.phone',
  parts: [
    { words: 'guide.phone.views' },
    { words: 'guide.phone.add' },
    { words: 'guide.phone.look' },
    { words: 'guide.phone.bigger' },
  ],
};

export const KEYBOARD_PAGE: HelpPageDefinition = {
  name: 'keyboard',
  words: 'guide.keyboard',
  parts: [
    { words: 'guide.keyboard.around' },
    { words: 'guide.keyboard.add', isSteps: true },
    { words: 'guide.keyboard.move', isSteps: true },
    { words: 'guide.keyboard.change' },
    { words: 'guide.keyboard.play' },
    { words: 'guide.keyboard.reader' },
    { words: 'guide.keyboard.all' },
  ],
};

export const PROBLEMS_PAGE: HelpPageDefinition = {
  name: 'problems',
  words: 'guide.problems',
  parts: [
    { words: 'guide.problems.nothing' },
    { words: 'guide.problems.quiet' },
    { words: 'guide.problems.red' },
    { words: 'guide.problems.grey' },
    { words: 'guide.problems.lost' },
    { words: 'guide.problems.missing' },
    { words: 'guide.problems.slow' },
  ],
};
