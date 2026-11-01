import { useState } from 'react';
import type { ReactNode } from 'react';
import { ProjectFileError } from '@rbs/program';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { ProjectStorage, ReadAssetFile } from '../storage/index';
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
};

// Reading an example fetches its file, which fails offline if this browser hasn't kept it yet.
function problemText(error: unknown, findText: FindText): string {
  if (error instanceof ProjectFileError) return findText(`storage.fileProblems.${error.problem}`);
  return findText('window.examples.openFailed');
}

// Opens one example at a time, and keeps the words of the last problem.
function useExampleOpen({ storage, findText, announcer, onOpened }: ExamplesListProps) {
  const [isOpening, setIsOpening] = useState(false);
  const [problem, setProblem] = useState('');

  async function open(example: ExampleProject): Promise<void> {
    setIsOpening(true);
    setProblem('');
    try {
      await storage.openExample(await example.read(), example.readAssetFile);
      onOpened();
    } catch (error) {
      // The problem is said once through the one announcer, not by a live region of its own (09 §13.1).
      const words = problemText(error, findText);
      setProblem(words);
      announcer.announce(words, 'assertive');
      setIsOpening(false);
    }
  }
  return { isOpening, problem, open };
}

/** The examples, as buttons, A to Z, under a search box. Picking one opens a copy of it as a new project. */
export function ExamplesList(props: ExamplesListProps): ReactNode {
  const { examples, findText } = props;
  const { isOpening, problem, open } = useExampleOpen(props);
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
    </>
  );
}
