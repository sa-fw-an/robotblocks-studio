import { readAiConfig } from '../ai/ai-config.ts';
import { makeAiLimit, readAiLimits } from '../ai/ai-limits.ts';
import { makeAiRoute } from '../ai/ai-route.ts';
import { loadBlockSpecs } from '../ai/block-specs.ts';
import { makeDebugTool } from '../ai/debug-tool.ts';
import { loadKnowledge } from '../ai/knowledge.ts';
import { makeReflectRoute } from '../ai/reflect-tool.ts';
import { tuneTool } from '../ai/tune-tool.ts';
import type { Feature } from '../routes.ts';

/** `ai`: the AI tools' routes. On only when AI_BASE_URL and AI_MODEL are filled in. */
export const ai: Feature = {
  name: 'ai',
  makeRoutes(environment) {
    const config = readAiConfig(environment);
    if (config === null) return null;
    // One set of limits for all the tools, so a caller can't ask more by using another tool.
    const checkLimit = makeAiLimit(readAiLimits(environment), Date.now);
    const specs = loadBlockSpecs();
    return {
      'POST /ai/debug': makeAiRoute(config, checkLimit, makeDebugTool(specs, loadKnowledge())),
      'POST /ai/tune': makeAiRoute(config, checkLimit, tuneTool),
      'POST /ai/reflect': makeReflectRoute(config, checkLimit, specs),
    };
  },
};
