import type { ReadAssetFile } from '../storage/index';
import { hasSearch, inWordOrder } from './word-order';

/** What an example is mostly about. */
export type ExampleGroup = 'songs' | 'sounds' | 'drawing' | 'games';

/** A project the app offers as an example: how its card looks, whether some of its blocks are missing, and its file. */
export type ExampleProject = {
  title: string;
  group: ExampleGroup;
  // One of the few good first picks, shown before the groups.
  isStarter: boolean;
  // The address of its picture. Undefined when it shows and plays nothing by itself.
  picture: string | undefined;
  hasMissingBlocks: boolean;
  read: () => Promise<string>;
  readAssetFile: ReadAssetFile;
};

/** The choices above the cards, in the order they show. */
export const GROUP_CHOICES = ['all', 'songs', 'sounds', 'drawing', 'games'] as const;
export type GroupChoice = (typeof GROUP_CHOICES)[number];

/** Cards under one heading. */
export type ExampleSection = {
  name: ExampleGroup | 'starters';
  shown: readonly ExampleProject[];
};

const GROUP_ORDER: readonly ExampleGroup[] = ['songs', 'sounds', 'drawing', 'games'];

/** The examples that match the search, A to Z under each heading. With all groups showing, the good first
 * picks come first, and are not shown again in their group. Headings with nothing under them are left out. */
export function sortIntoSections(
  examples: readonly ExampleProject[],
  choice: GroupChoice,
  search: string,
): ExampleSection[] {
  const found = inWordOrder(examples, (example) => example.title).filter((example) =>
    hasSearch(example.title, search),
  );
  const hasStarters = choice === 'all';
  const sections: ExampleSection[] = GROUP_ORDER.filter(
    (name) => choice === 'all' || choice === name,
  ).map((name) => ({
    name,
    shown: found.filter((example) => example.group === name && !(hasStarters && example.isStarter)),
  }));
  if (hasStarters) {
    sections.unshift({ name: 'starters', shown: found.filter((example) => example.isStarter) });
  }
  return sections.filter(({ shown }) => shown.length > 0);
}
