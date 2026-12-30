import { definePlugin } from '@rbs/plugin-api';
import musicKeyboardBlock from './blocks/music-keyboard';
import { KeyboardView } from './keyboard-view';
import { KEYBOARD_TEMPLATES } from './templates';

export default definePlugin({
  privacy: 'music-keyboard.privacy',
  blocks: [musicKeyboardBlock],
  templates: KEYBOARD_TEMPLATES,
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
