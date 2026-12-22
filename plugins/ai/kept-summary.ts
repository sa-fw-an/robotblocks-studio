import { isPlainObject } from '@rbs/plugin-api';
import type { EditStep, Project } from '@rbs/plugin-api';

/** The summary of the last Reflection talk about this project, or undefined when it keeps none. */
export function readSummary(project: Project): string | undefined {
  const data = project.pluginData.ai;
  return isPlainObject(data) && typeof data.summary === 'string' ? data.summary : undefined;
}

/** The edit step that keeps a talk's summary with the project, in place of the one before. */
export function keepSummaryStep(project: Project, summary: string): EditStep {
  const before = project.pluginData.ai;
  return {
    label: 'ai.edits.keepSummary',
    source: 'tool',
    changes: [{ kind: 'setPluginData', plugin: 'ai', before, after: { summary } }],
    focus: [],
  };
}

/** The edit step that takes the summary out of the project. */
export function removeSummaryStep(project: Project): EditStep {
  const before = project.pluginData.ai;
  return {
    label: 'ai.edits.removeSummary',
    source: 'user',
    changes: [{ kind: 'setPluginData', plugin: 'ai', before }],
    focus: [],
  };
}
