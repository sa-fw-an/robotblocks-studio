import { clearProjectChanges, pluginOfName } from '@rbs/plugin-api';
import type { EditStep, PluginApi, Project } from '@rbs/plugin-api';
import type { Lesson } from './lesson';
import type { Starter } from './starters/starter';

/** The names of the plugins a lesson's blocks come from that are not on now. */
export function findMissingPlugins(api: PluginApi, starter: Starter): string[] {
  const known = new Set(api.blocks.list().map((block) => block.name));
  const missing = new Set<string>();
  for (const block of Object.values(starter.blocks)) {
    if (!known.has(block.name)) missing.add(pluginOfName(block.name));
  }
  return [...missing];
}

/** One edit step that puts the lesson's blocks in place of every stack, so one undo brings the old ones back. */
export function openLessonStep(project: Project, lesson: Lesson): EditStep {
  const changes = clearProjectChanges(project);
  const { blocks, stacks } = lesson.starter;
  for (const [id, block] of Object.entries(blocks)) changes.push({ kind: 'addBlock', id, block });
  stacks.forEach((stack, index) => {
    changes.push({ kind: 'addStack', index, stack });
  });
  const focus = stacks.map((stack) => stack.top);
  return { label: 'lessons.lesson.stepLabel', source: 'tool', changes, focus };
}
