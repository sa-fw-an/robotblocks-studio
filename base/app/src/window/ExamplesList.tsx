import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Position } from '@rbs/plugin-api';
import { ProjectFileError } from '@rbs/program';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { ProjectStorage, ReadAssetFile } from '../storage/index';
import { OpenChoiceQuestion, openAsChosen, useOpenChoice } from '../storage/open-choice';
import { EmptyState } from './EmptyState';
import { ListSearch } from './ListSearch';
import { hasSearch, inWordOrder } from './word-order';

/** A project the app offers as an example: its title, whether some of its blocks are missing, and its file. */
export type ExampleProject = {
  title: string;
  hasMissingBlocks: boolean;
  read: () => Promise<string>;
  readAssetFile: ReadAssetFile;
};

type ExamplesListProps = {
  examples: readonly ExampleProject[];
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  onOpened: () => void;
  mergeSpot: () => Position;
};

// Reading an example fetches its file, which fails offline if this browser hasn't kept it yet.
// The browser says a fetch failed with a TypeError. Any other error is a bug, so it has no words.
function problemText(error: unknown, findText: FindText): string | undefined {
  if (error instanceof ProjectFileError) return findText(`storage.fileProblems.${error.problem}`);
  if (error instanceof TypeError) return findText('window.examples.openFailed');
  return undefined;
}

// Opens one example at a time, and keeps the words of the last problem. Cancel opens nothing.
function useExampleOpen(props: ExamplesListProps) {
  const { storage, findText, announcer, onOpened } = props;
  const [isOpening, setIsOpening] = useState(false);
  const [problem, setProblem] = useState('');
  const { question, askHowToOpen } = useOpenChoice(storage);

  async function open(example: ExampleProject): Promise<void> {
    setIsOpening(true);
    setProblem('');
    try {
      const choice = await askHowToOpen(example.title);
      const ways = {
        replace: async () => storage.openExample(await example.read(), example.readAssetFile),
        merge: async (at: Position) =>
          storage.mergeExample(await example.read(), example.readAssetFile, at),
      };
      const problems = await openAsChosen(choice, ways, props.mergeSpot);
      // Cancel leaves Examples open, to pick again.
      if (problems === undefined) setIsOpening(false);
      else onOpened();
    } catch (error) {
      setIsOpening(false);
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
  return { isOpening, problem, open, question };
}

/** The examples, as buttons, A to Z, under a search box. Picking one opens a copy of it as a new project, or merges it in. */
export function ExamplesList(props: ExamplesListProps): ReactNode {
  const { examples, findText } = props;
  const { isOpening, problem, open, question } = useExampleOpen(props);
  const [search, setSearch] = useState('');
  const shown = inWordOrder(examples, (example) => example.title).filter((example) =>
    hasSearch(example.title, search),
  );
  return (
    <>
      <p>{findText('window.examples.intro')}</p>
      <p>{problem}</p>
      <ListSearch
        label={findText('window.examples.search')}
        search={search}
        setSearch={setSearch}
      />
      {shown.length === 0 && (
        <EmptyState icon="book" words={findText('window.examples.noMatches')} />
      )}
      <ul className="rbs-examples">
        {shown.map((example) => (
          <li key={example.title}>
            <button type="button" disabled={isOpening} onClick={() => void open(example)}>
              <span>{example.title}</span>
              {example.hasMissingBlocks && (
                <span className="rbs-examples-missing">
                  {findText('window.examples.missingBlocks')}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {question !== undefined && <OpenChoiceQuestion question={question} findText={findText} />}
    </>
  );
}
