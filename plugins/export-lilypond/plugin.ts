import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-lilypond',
  version: 1,
  api: 2,
  title: 'export-lilypond.title',
  description: 'export-lilypond.description',
  icon: 'scoreFile',
  needs: ['music', 'score', 'logic'],
  group: 'files',
} satisfies PluginInfo;
