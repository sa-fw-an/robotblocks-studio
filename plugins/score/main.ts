import { definePlugin } from '@rbs/plugin-api';
import { scoreDrum } from './drum-names';
import { readScore } from './read-score';
import type { ScoreService } from './services';

const scoreService: ScoreService = { read: readScore, placeDrum: scoreDrum };

export default definePlugin({
  start(api) {
    api.services.provide('score', scoreService);
  },
});
