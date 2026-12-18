import { definePlugin } from '@rbs/plugin-api';
import { IntroFilm } from './intro-film';

export default definePlugin({
  pieces: [
    {
      name: 'film',
      space: 'intro',
      order: 0,
      label: 'intro.title',
      intro: { view: IntroFilm, chapterLine: 'intro.chapterLine' },
    },
  ],
});
