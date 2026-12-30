import { pluginOfName } from '@rbs/plugin-api';
import type { PluginApi, Project } from '@rbs/plugin-api';
import type { Lesson } from './lesson';
import { lessonKey } from './lesson';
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

/** Puts the lesson in place of the open project, the way Replace does, so the old project is kept first. */
export async function openLesson(api: PluginApi, lesson: Lesson): Promise<void> {
  const project: Project = {
    ...api.program.read(),
    title: api.text.find(lessonKey(lesson, 'title')),
    modified: new Date().toISOString(),
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    ...lesson.starter,
  };
  await api.files.replaceOpen(JSON.stringify(project));
}
