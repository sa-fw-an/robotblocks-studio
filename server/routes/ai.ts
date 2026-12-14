import { readAiConfig } from '../ai/ai-config.ts';
import type { Feature } from '../routes.ts';

/** `ai`: the AI tools' routes. On only when AI_BASE_URL and AI_MODEL are filled in. */
export const ai: Feature = {
  name: 'ai',
  makeRoutes(environment) {
    const config = readAiConfig(environment);
    if (config === null) return null;
    return {};
  },
};
