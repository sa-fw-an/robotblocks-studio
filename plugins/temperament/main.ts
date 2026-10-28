import { definePlugin } from '@rbs/plugin-api';
import temperamentBlock from './blocks/temperament';
import { countProjectChange } from './project-changes';
import { TemperamentView } from './temperament-view';

export default definePlugin({
  blocks: [temperamentBlock],
  tools: [
    {
      name: 'tuning',
      title: 'temperament.title',
      icon: 'dial',
      view: TemperamentView,
      minWidth: 320,
      minHeight: 420,
    },
  ],
  start(api) {
    api.messages.on('program.changed', countProjectChange);
  },
});
