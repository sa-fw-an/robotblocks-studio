import { definePlugin } from '@rbs/plugin-api';
import { readScore } from './read-score';
import type { ScoreService } from './services';

const scoreService: ScoreService = { read: readScore };

export default definePlugin({
  start(api) {
    api.services.provide('score', scoreService);
  },
});
