import { definePlugin } from '@rbs/plugin-api';
import musicKeyboardBlock from './blocks/music-keyboard';
import { KeyboardView } from './keyboard-view';

export default definePlugin({
  blocks: [musicKeyboardBlock],
  tools: [
    {
      name: 'keys',
      title: 'music-keyboard.title',
      description: 'music-keyboard.toolDescription',
      group: 'tools.make',
      color: 'music.pitch',
      icon: 'keys',
      view: KeyboardView,
      minWidth: 400,
      minHeight: 460,
    },
  ],
});
