import { definePlugin } from '@rbs/plugin-api';
import { makeServerCheck } from './server-health';

export default definePlugin({
  start(api) {
    api.services.provide('server-check', makeServerCheck(api));
  },
});
