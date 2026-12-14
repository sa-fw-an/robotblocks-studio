import { readAiConfig } from '../ai/ai-config.ts';
import { makeAiRoute } from '../ai/ai-route.ts';
import { debugTool } from '../ai/debug-tool.ts';
import { makeRateLimit } from '../ai/rate-limit.ts';
import { reflectTool } from '../ai/reflect-tool.ts';
import { tuneTool } from '../ai/tune-tool.ts';
import type { Feature } from '../routes.ts';

/** `ai`: the AI tools' routes. On only when AI_BASE_URL and AI_MODEL are filled in. */
export const ai: Feature = {
  name: 'ai',
  makeRoutes(environment) {
    const config = readAiConfig(environment);
    if (config === null) return null;
    // One limit for all the tools, so a caller can't ask more by using another tool.
    const isAllowed = makeRateLimit(Date.now);
    return {
      'POST /ai/debug': makeAiRoute(config, isAllowed, debugTool),
      'POST /ai/tune': makeAiRoute(config, isAllowed, tuneTool),
      'POST /ai/reflect': makeAiRoute(config, isAllowed, reflectTool),
    };
  },
};
