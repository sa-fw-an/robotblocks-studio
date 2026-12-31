import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { Position } from '@rbs/plugin-api';
import type { OpenProblem } from '@rbs/program';
import type { FindText } from '../find-text';
import { shownTitle } from '../shown-title';
import { fillWords } from '../window/language-files';
import { DAYS_KEPT } from './deleted-projects';
import type { PickedFile } from './pick-file';
import type { ProjectStorage } from './project-storage';

/** How to open a project while another one with blocks is open: in its place, or merged into it. */
export type OpenChoice = 'replace' | 'merge';

/** A "Replace or merge?" question waiting for the user. Undefined is Cancel. */
export type OpenQuestion = {
  title: string;
  // A plugin keeps a copy of the open project before Replace, so it doesn't go to Recently deleted.
  isKeptByPlugin: boolean;
  answer: (choice: OpenChoice | undefined) => void;
};

/** Asks "Replace or merge?" and waits. An open project with no blocks, or only its untouched
    first blocks, has nothing to keep, so it is replaced at once. */
export function useOpenChoice(storage: ProjectStorage) {
  const [question, setQuestion] = useState<OpenQuestion>();
  function askHowToOpen(title: string): Promise<OpenChoice | undefined> {
    const hasBlocks = Object.keys(storage.currentProject().blocks).length > 0;
    if (!hasBlocks || storage.isCurrentBlank()) return Promise.resolve('replace');
    return new Promise((resolve) => {
      setQuestion({
        title,
        isKeptByPlugin: storage.hasReplaceKeeper(),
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

/** Project file bytes to open, the name "Replace or merge?" shows, and the device file Save can write back to, if any. */
export type ProjectBytes = {
  bytes: Uint8Array;
  title: string;
  handle: FileSystemFileHandle | undefined;
};

// The project opened from a file keeps the file, so Save writes back to it. A merged file stays apart.
async function openInPlace(storage: ProjectStorage, project: ProjectBytes): Promise<OpenProblem[]> {
  const problems = await storage.openFromFile(project.bytes);
  const { handle } = project;
  if (handle !== undefined) await storage.keepFileHandle(storage.currentProject().id, handle);
  return problems;
}

/** Opens project file bytes the way the user chooses: in place of the open project, or merged into it. */
export async function openProjectBytes(
  { storage, askHowToOpen, mergeSpot }: FileOpening,
  project: ProjectBytes,
): Promise<OpenProblem[] | undefined> {
  const choice = await askHowToOpen(project.title);
  const ways = {
    replace: () => openInPlace(storage, project),
    merge: (at: Position) => storage.mergeFromFile(project.bytes, at),
  };
  return openAsChosen(choice, ways, mergeSpot);
}

/** Opens one of our own project files the way the user chooses. */
export async function openProjectFile(
  opening: FileOpening,
  picked: PickedFile,
): Promise<OpenProblem[] | undefined> {
  const bytes = new Uint8Array(await picked.file.arrayBuffer());
  const project = { bytes, title: picked.file.name, handle: picked.handle };
  return openProjectBytes(opening, project);
}

type OpenChoiceQuestionProps = { question: OpenQuestion; findText: FindText };

/** Replace, Merge or Cancel, for the project about to open. Replace is the main answer. */
export function OpenChoiceQuestion({ question, findText }: OpenChoiceQuestionProps): ReactNode {
  const title = shownTitle(question.title, findText);
  const copyWords = question.isKeptByPlugin ? 'copyKept' : 'copyInRecentlyDeleted';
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
      <p>{fillWords(findText(`storage.openChoice.${copyWords}`), { days: DAYS_KEPT })}</p>
    </DialogBox>
  );
}
