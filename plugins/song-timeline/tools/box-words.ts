import type { BlockId, PluginApi, Project } from '@rbs/plugin-api';
import type { PlayedBar } from '../../music/services';
import { barsOf } from '../layout';
import type { Span } from '../layout';
import type { Box } from '../read-rows';

/** Finds the tool's words by their key, with each `{mark}` filled in. */
export function wordsOf(api: PluginApi, key: string, values: Record<string, string> = {}): string {
  return Object.entries(values).reduce(
    (words, [mark, value]) => words.replace(`{${mark}}`, () => value),
    api.text.find(key),
  );
}

/** What a box is called: its parts, one after another, or that it holds other blocks. */
export function nameOfBox(api: PluginApi, { parts }: Box): string {
  return parts.length === 0 ? api.text.find('otherBlocks') : parts.join(' + ');
}

/** What a row is called: its Start's name, or "turtle 2" when it has none. */
export function nameOfRow(api: PluginApi, project: Project, start: BlockId, index: number): string {
  const name = project.blocks[start]?.slots?.name;
  if (typeof name === 'string' && name.trim() !== '') return name;
  return wordsOf(api, 'turtleNumber', { number: String(index + 1) });
}

/** What else there is to say about a box: how often it plays, and in which bars. */
export function factsOfBox(api: PluginApi, span: Span, bars: readonly PlayedBar[]): string[] {
  const { times, length } = span.box;
  const facts = times === 1 ? [] : [wordsOf(api, 'times', { count: String(times) })];
  if (length === 'cut') return [...facts, api.text.find('playsOn')];
  if (length === 'failed') return [...facts, api.text.find('stopsHere')];
  const played = barsOf(bars, span);
  if (played === undefined) return facts;
  const [first, last] = [String(played.first), String(played.last)];
  const key = first === last ? 'oneBar' : 'bars';
  return [...facts, wordsOf(api, key, { first, last })];
}
