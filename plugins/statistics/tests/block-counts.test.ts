import type { Project, ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { countBlocksByPlugin } from '../block-counts';

function projectOf(blockNames: string[]): Project {
  const blocks: Record<string, ProjectBlock> = {};
  blockNames.forEach((name, index) => {
    blocks[`b${String(index)}`] = { name };
  });
  const project = { format: 1, id: 'p1', title: '', created: '', modified: '', app: '' };
  return { ...project, plugins: [], settings: {}, pluginData: {}, assets: [], stacks: [], blocks };
}

const TITLES: Record<string, string> = { logic: 'Logic', music: 'Music', turtle: 'Turtle' };
const titleOf = (plugin: string) => TITLES[plugin] ?? plugin;

test('each block counts for the plugin its full name starts with', () => {
  const project = projectOf(['music.note', 'music.pitch', 'logic.start']);

  expect(countBlocksByPlugin(project, titleOf)).toEqual([
    { plugin: 'music', title: 'Music', count: 2 },
    { plugin: 'logic', title: 'Logic', count: 1 },
  ]);
});

test('the plugin with the most blocks comes first', () => {
  const project = projectOf(['logic.start', 'turtle.forward', 'turtle.right', 'turtle.forward']);

  const order = countBlocksByPlugin(project, titleOf).map((bar) => bar.plugin);

  expect(order).toEqual(['turtle', 'logic']);
});

test('plugins with the same count go A to Z by their title', () => {
  const project = projectOf(['turtle.forward', 'music.note', 'logic.start']);
  const reversedTitles = (plugin: string) => (plugin === 'turtle' ? 'Aardvark' : titleOf(plugin));

  const order = countBlocksByPlugin(project, reversedTitles).map((bar) => bar.title);

  expect(order).toEqual(['Aardvark', 'Logic', 'Music']);
});

test('a project with no blocks has no bars', () => {
  expect(countBlocksByPlugin(projectOf([]), titleOf)).toEqual([]);
});
