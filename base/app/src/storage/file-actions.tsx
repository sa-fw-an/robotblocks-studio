import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { Position } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { downloadProject } from './download-file';
import { OpenChoiceQuestion, openProjectFile, useOpenChoice } from './open-choice';
import { pickProjectFile } from './pick-file';
import type { ProjectStorage } from './project-storage';
import { SameProjectDialog } from './same-project-question';
import { fileProblemText, useSameProjectChoice } from './use-my-projects';

/** Saving and opening project files from anywhere in the window, like Ctrl/Cmd+S and Ctrl/Cmd+O (09 §7.1). */
export type FileActions = {
  save: () => void;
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

function FileProblemDialog(props: { problem: FileProblem; findText: FindText; close: () => void }) {
  return (
    <DialogBox
      role="alertdialog"
      title={props.problem.title}
      confirm={{ words: props.findText('storage.ok'), press: props.close }}
    >
      <p>{props.problem.words}</p>
    </DialogBox>
  );
}

// A file that can't be opened says why; a save that fails says so. Other open errors go on to the app.
function useFileProblem(findText: FindText) {
  const [problem, setProblem] = useState<FileProblem>();
  return {
    problem,
    close: () => {
      setProblem(undefined);
    },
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
    const file = await pickProjectFile();
    if (file === undefined) return;
    await openProjectFile({ storage, askHowToOpen, mergeSpot }, file, choose).catch(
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
      {fileProblem.problem !== undefined && (
        <FileProblemDialog
          problem={fileProblem.problem}
          findText={findText}
          close={fileProblem.close}
        />
      )}
    </>
  );
  return {
    save: () =>
      void downloadProject(storage, findText('storage.untitled')).catch(
        fileProblem.showSaveProblem,
      ),
    open: () => void open(),
    dialogs,
  };
}
