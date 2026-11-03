import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { Position } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { OpenChoiceQuestion, openProjectFile, useOpenChoice } from './open-choice';
import { pickProjectFile } from './pick-file';
import { saveProjectFile } from './save-file';
import type { SaveWay } from './save-file';
import type { ProjectStorage } from './project-storage';
import { SameProjectDialog } from './same-project-question';
import { fileProblemText, useSameProjectChoice } from './use-my-projects';

/** Saving and opening project files from anywhere in the window, like Ctrl/Cmd+S and Ctrl/Cmd+O (09 §7.1). */
export type FileActions = {
  save: (way: SaveWay) => void;
  open: () => void;
  /** The questions and problems these actions show. Draw it somewhere in the window. */
  dialogs: ReactNode;
};

type FileActionsParts = {
  storage: ProjectStorage;
  findText: FindText;
  mergeSpot: () => Position;
};

type FileProblem = { title: string; words: string };

// A file that can't be opened says why; a save that fails says so. Other open errors go on to the app.
function useFileProblem(findText: FindText) {
  const [problem, setProblem] = useState<FileProblem>();
  const dialog = problem !== undefined && (
    <DialogBox
      role="alertdialog"
      title={problem.title}
      confirm={{
        words: findText('storage.ok'),
        press: () => {
          setProblem(undefined);
        },
      }}
    >
      <p>{problem.words}</p>
    </DialogBox>
  );
  return {
    dialog,
    showOpenProblem: (error: unknown) => {
      const words = fileProblemText(error, findText);
      setProblem({ title: findText('storage.openFailed'), words });
    },
    showSaveProblem: () => {
      setProblem({
        title: findText('storage.saveFailed'),
        words: findText('storage.saveFailedWords'),
      });
    },
  };
}

/** Saves the open project to a file, and opens a project file through the same questions as My Projects (05 §11.3). */
export function useFileActions({ storage, findText, mergeSpot }: FileActionsParts): FileActions {
  const { question, askHowToOpen } = useOpenChoice(storage);
  const { pendingChoice, choose } = useSameProjectChoice();
  const fileProblem = useFileProblem(findText);
  async function open(): Promise<void> {
    const picked = await pickProjectFile(findText('storage.fileType'));
    if (picked === undefined) return;
    await openProjectFile({ storage, askHowToOpen, mergeSpot }, picked, choose).catch(
      fileProblem.showOpenProblem,
    );
  }
  const dialogs = (
    <>
      {question !== undefined && <OpenChoiceQuestion question={question} findText={findText} />}
      {pendingChoice !== undefined && (
        <SameProjectDialog
          title={pendingChoice.title}
          findText={findText}
          onAnswer={pendingChoice.answer}
        />
      )}
      {fileProblem.dialog}
    </>
  );
  return {
    save: (way) => {
      const words = {
        untitled: findText('storage.untitled'),
        fileType: findText('storage.fileType'),
      };
      saveProjectFile(storage, words, way).catch(fileProblem.showSaveProblem);
    },
    open: () => void open(),
    dialogs,
  };
}
