import './examples.css';
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ToolChoices } from '@rbs/plugin-api';
import type { Position } from '@rbs/plugin-api';
import { ProjectFileError } from '@rbs/program';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { isQuotaError } from '../storage/disk-full';
import type { ProjectStorage } from '../storage/index';
import { openAsChosen } from '../storage/open-choice';
import { useOpening } from '../storage/use-opening';
import { EmptyState } from './EmptyState';
import { GROUP_CHOICES, sortIntoSections } from './example-groups';
import type { ExampleProject, GroupChoice } from './example-groups';
import { ExampleCards } from './ExampleCards';
import { ListSearch } from './ListSearch';

export type ExamplesListProps = {
  examples: readonly ExampleProject[];
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  onOpened: () => void;
  mergeSpot: () => Position;
};

// Reading an example fetches its file, which fails offline if this browser hasn't kept it yet.
// The browser says a fetch failed with a TypeError. A full disk has no room for a copy of the open project.
function problemText(error: unknown, findText: FindText): string | undefined {
  if (error instanceof ProjectFileError) return findText(`storage.fileProblems.${error.problem}`);
  if (isQuotaError(error)) return findText('storage.full');
  if (error instanceof TypeError) return findText('window.examples.openFailed');
  return undefined;
}

// Opens one example at a time, and keeps the words of the last problem. Cancel opens nothing.
function useExampleOpen(props: ExamplesListProps) {
  const { storage, findText, announcer, onOpened } = props;
  const [isAsked, setIsAsked] = useState(false);
  const [openingTitle, setOpeningTitle] = useState<string>();
  const [problem, setProblem] = useState('');
  const { askHowToOpen, dialogs } = useOpening(storage, findText);

  async function open(example: ExampleProject): Promise<void> {
    setIsAsked(true);
    setProblem('');
    try {
      const choice = await askHowToOpen(example.title);
      if (choice !== undefined) setOpeningTitle(example.title);
      const ways = {
        replace: async () => storage.openExample(await example.read(), example.readAssetFile),
        merge: async (at: Position) =>
          storage.mergeExample(await example.read(), example.readAssetFile, at),
      };
      const problems = await openAsChosen(choice, ways, props.mergeSpot);
      // Cancel leaves Examples open, to pick again.
      if (problems === undefined) setIsAsked(false);
      else onOpened();
    } catch (error) {
      setIsAsked(false);
      setOpeningTitle(undefined);
      const words = problemText(error, findText);
      if (words === undefined) {
        window.reportError(error);
        return;
      }
      // The problem is said once through the one announcer, not by a live region of its own.
      setProblem(words);
      announcer.announce(words, 'assertive');
    }
  }
  return { isAsked, openingTitle, problem, open, dialogs };
}

type ExamplesBarProps = {
  findText: FindText;
  search: string;
  setSearch: (search: string) => void;
  group: GroupChoice;
  setGroup: (group: GroupChoice) => void;
  // Why the last one picked didn't open, or nothing.
  problem: string;
};

// The search box, the group choices and the last problem, which stay on top while the cards scroll.
function ExamplesBar(props: ExamplesBarProps) {
  const { findText, search, setSearch, group, setGroup, problem } = props;
  const bar = useRef<HTMLDivElement>(null);
  // Another group starts from its first card, however far down the last one was read.
  function showGroup(value: string): void {
    setGroup(GROUP_CHOICES.find((choice) => choice === value) ?? 'all');
    bar.current?.closest('.rbs-dialog-body')?.scrollTo({ top: 0 });
  }
  return (
    <div ref={bar} className="rbs-examples-bar">
      <ListSearch
        label={findText('window.examples.search')}
        search={search}
        setSearch={setSearch}
      />
      <ToolChoices
        label={findText('window.examples.show')}
        choices={GROUP_CHOICES.map((value) => ({
          value,
          label: findText(`window.examples.groups.${value}`),
        }))}
        chosen={group}
        onChoose={showGroup}
      />
      {problem !== '' && <p>{problem}</p>}
    </div>
  );
}

/** The examples as picture cards under a search box, one group at a time or all. Picking one opens a copy of it, or merges it in. */
export function ExamplesList(props: ExamplesListProps): ReactNode {
  const { examples, findText } = props;
  const { isAsked, openingTitle, problem, open, dialogs } = useExampleOpen(props);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<GroupChoice>('all');
  const sections = sortIntoSections(examples, group, search);
  return (
    <>
      <p>{findText('window.examples.intro')}</p>
      <ExamplesBar {...{ findText, search, setSearch, group, setGroup, problem }} />
      {sections.length === 0 && (
        <EmptyState icon="examples" words={findText('window.examples.noMatches')} />
      )}
      {sections.map(({ name, shown }) => (
        <ExampleCards
          key={name}
          title={findText(`window.examples.groups.${name}`)}
          examples={shown}
          findText={findText}
          isAsked={isAsked}
          openingTitle={openingTitle}
          open={(example) => void open(example)}
        />
      ))}
      {dialogs}
    </>
  );
}
