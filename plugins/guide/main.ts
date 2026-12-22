import { definePlugin } from '@rbs/plugin-api';
import { ACTIONS_PAGE } from './actions-page';
import { BLOCKS_PAGE } from './blocks-page';
import { DRAWING_PAGE } from './drawing-page';
import { DRUMS_PAGE } from './drums-page';
import { FIRST_PROJECT_PAGE } from './first-project-page';
import { MUSIC_PAGE } from './music-page';
import { KEYBOARD_PAGE, PHONE_PAGE, PROBLEMS_PAGE, SAVING_PAGE, TOOLS_PAGE } from './window-pages';

export default definePlugin({
  helpPages: [
    FIRST_PROJECT_PAGE,
    BLOCKS_PAGE,
    MUSIC_PAGE,
    DRUMS_PAGE,
    DRAWING_PAGE,
    ACTIONS_PAGE,
    TOOLS_PAGE,
    SAVING_PAGE,
    PHONE_PAGE,
    KEYBOARD_PAGE,
    PROBLEMS_PAGE,
  ],
});
