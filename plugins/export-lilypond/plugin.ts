import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'export-lilypond',
  version: 1,
  api: 1,
  title: 'export-lilypond.title',
  description: 'export-lilypond.description',
  icon: 'scoreFile',
  needs: ['music', 'score'],
} satisfies PluginInfo;
