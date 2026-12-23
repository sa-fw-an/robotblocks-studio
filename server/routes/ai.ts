import { readAiConfig } from '../ai/ai-config.ts';
import { makeAiLimit, readAiLimits } from '../ai/ai-limits.ts';
import { makeAiRoute } from '../ai/ai-route.ts';
import { loadBlockSpecs } from '../ai/block-specs.ts';
import { makeBuildTool } from '../ai/build-tool.ts';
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
    const limit = makeAiLimit(readAiLimits(environment), Date.now);
    const specs = loadBlockSpecs();
    const knowledge = loadKnowledge();
    return {
      'POST /ai/debug': makeAiRoute(config, limit, makeDebugTool(specs, knowledge)),
      'POST /ai/build': makeAiRoute(config, limit, makeBuildTool(specs, knowledge)),
      'POST /ai/tune': makeAiRoute(config, limit, tuneTool),
      'POST /ai/reflect': makeReflectRoute(config, limit, specs),
    };
  },
};
