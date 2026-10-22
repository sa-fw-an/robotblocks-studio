import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import type { ProjectStorage } from '../storage/index';

/** A project the app offers as an example: its title, whether some of its blocks are missing, and its file. */
export type ExampleProject = {
  title: string;
  hasMissingBlocks: boolean;
  read: () => Promise<string>;
};

type ExamplesListProps = {
  examples: readonly ExampleProject[];
  storage: ProjectStorage;
  findText: FindText;
  onOpened: () => void;
};

/** The examples, as buttons. Picking one opens a copy of it as a new project. */
export function ExamplesList({
  examples,
  storage,
  findText,
  onOpened,
}: ExamplesListProps): ReactNode {
  async function open(example: ExampleProject): Promise<void> {
    await storage.openExample(await example.read());
    onOpened();
  }
  return (
    <>
      <p>{findText('window.examples.intro')}</p>
      <ul className="rbs-examples">
        {examples.map((example) => (
          <li key={example.title}>
            <button type="button" onClick={() => void open(example)}>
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
