import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'data',
  version: 1,
  api: 2,
  title: 'data.title',
  description: 'data.description',
  icon: 'layers',
  needs: ['logic'],
  // Inside `as-thread`, the heap blocks use the heap of the turtle this thread drives.
  optionalNeeds: ['turtle'],
  group: 'blocks',
} satisfies PluginInfo;
