import { definePlugin } from '@rbs/plugin-api';
import musicKeyboardBlock from './blocks/music-keyboard';
import { KeyboardView } from './keyboard-view';

export default definePlugin({
  blocks: [musicKeyboardBlock],
  tools: [
    {
      name: 'keys',
      title: 'music-keyboard.title',
      icon: 'keys',
      view: KeyboardView,
      minWidth: 320,
      minHeight: 360,
    },
  ],
});
