import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { Position } from '@rbs/plugin-api';
import type { OpenProblem } from '@rbs/program';
import type { FindText } from '../find-text';
import { fillWords } from '../window/language-files';
import type { PickedFile } from './pick-file';
import type { ChooseForSameProject } from './project-files';
import type { ProjectStorage } from './project-storage';

/** How to open a project while another one with blocks is open: in its place, or merged into it (05 §11). */
export type OpenChoice = 'replace' | 'merge';

/** A "Replace or merge?" question waiting for the user. Undefined is Cancel. */
export type OpenQuestion = { title: string; answer: (choice: OpenChoice | undefined) => void };

/** Asks "Replace or merge?" and waits. An open project without blocks has nothing to keep, so it is replaced at once. */
export function useOpenChoice(storage: ProjectStorage) {
  const [question, setQuestion] = useState<OpenQuestion>();
  function askHowToOpen(title: string): Promise<OpenChoice | undefined> {
    if (Object.keys(storage.currentProject().blocks).length === 0)
      return Promise.resolve('replace');
    return new Promise((resolve) => {
      setQuestion({
        title,
        answer: (choice) => {
          setQuestion(undefined);
          resolve(choice);
        },
      });
    });
  }
  return { question, askHowToOpen };
}

/** The two ways one project can open: in place of the open one, or merged into it at a spot. */
export type OpenWays = {
  replace: () => Promise<OpenProblem[]>;
  merge: (at: Position) => Promise<OpenProblem[]>;
};

/** Opens the way the user chose, with what the open check found. Cancel opens nothing and gives undefined. */
export async function openAsChosen(
  choice: OpenChoice | undefined,
  ways: OpenWays,
  mergeSpot: () => Position,
): Promise<OpenProblem[] | undefined> {
  if (choice === undefined) return undefined;
  return choice === 'merge' ? ways.merge(mergeSpot()) : ways.replace();
}

/** What opening a project file needs: storage, the "Replace or merge?" question, and where merged blocks go. */
export type FileOpening = {
  storage: ProjectStorage;
  askHowToOpen: (title: string) => Promise<OpenChoice | undefined>;
  mergeSpot: () => Position;
};

// The project opened from a file keeps the file, so Save writes back to it (10 §8). A merged file stays apart.
async function openInPlace(
  storage: ProjectStorage,
  bytes: Uint8Array,
  picked: PickedFile,
  choose: ChooseForSameProject,
): Promise<OpenProblem[]> {
  const problems = await storage.openFromFile(bytes, choose);
  const { handle } = picked;
  if (handle !== undefined) await storage.keepFileHandle(storage.currentProject().id, handle);
  return problems;
}

/** Opens a project file the way the user chooses. My Projects and Ctrl/Cmd+O both open files this way. */
export async function openProjectFile(
  { storage, askHowToOpen, mergeSpot }: FileOpening,
  picked: PickedFile,
  choose: ChooseForSameProject,
): Promise<OpenProblem[] | undefined> {
  const choice = await askHowToOpen(picked.file.name);
  const bytes = new Uint8Array(await picked.file.arrayBuffer());
  const ways = {
    replace: () => openInPlace(storage, bytes, picked, choose),
    merge: (at: Position) => storage.mergeFromFile(bytes, at),
  };
  return openAsChosen(choice, ways, mergeSpot);
}

type OpenChoiceQuestionProps = { question: OpenQuestion; findText: FindText };

/** Replace, Merge or Cancel, for the project about to open. Replace is the main answer, as opening was before. */
export function OpenChoiceQuestion({ question, findText }: OpenChoiceQuestionProps): ReactNode {
  const title = question.title === '' ? findText('storage.untitled') : question.title;
  return (
    <DialogBox
      role="alertdialog"
      title={findText('storage.openChoice.title')}
      confirm={{
        words: findText('storage.openChoice.replace'),
        press: () => {
          question.answer('replace');
        },
      }}
      other={{
        words: findText('storage.openChoice.merge'),
        press: () => {
          question.answer('merge');
        },
      }}
      cancel={{
        words: findText('storage.cancel'),
        press: () => {
          question.answer(undefined);
        },
      }}
    >
      <p>{fillWords(findText('storage.openChoice.words'), { title })}</p>
    </DialogBox>
  );
}
