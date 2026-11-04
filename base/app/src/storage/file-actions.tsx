import type { ReactNode } from 'react';
import type { Position } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';
import { fillWords } from '../window/language-files';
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
  /** The questions these actions ask. Draw it somewhere in the window. */
  dialogs: ReactNode;
};

type FileActionsParts = {
  storage: ProjectStorage;
  findText: FindText;
  mergeSpot: () => Position;
  notifications: Pick<NotificationStore, 'notify'>;
};

// A file that can't be opened says why, and a save that fails says so, as an error notification (09 §10).
// Other open errors go on to the app.
function makeFileProblems({ findText, notifications }: FileActionsParts) {
  function notifyProblem(title: string, problem: string): void {
    const words = fillWords(findText('storage.fileProblem'), { title, problem });
    notifications.notify({ kind: 'error', words });
  }
  return {
    showOpenProblem: (error: unknown) => {
      notifyProblem(findText('storage.openFailed'), fileProblemText(error, findText));
    },
    showSaveProblem: () => {
      notifyProblem(findText('storage.saveFailed'), findText('storage.saveFailedWords'));
    },
  };
}

/** Saves the open project to a file, and opens a project file through the same questions as My Projects (05 §11.3). */
export function useFileActions(parts: FileActionsParts): FileActions {
  const { storage, findText, mergeSpot } = parts;
  const { question, askHowToOpen } = useOpenChoice(storage);
  const { pendingChoice, choose } = useSameProjectChoice();
  const fileProblems = makeFileProblems(parts);
  async function open(): Promise<void> {
    const picked = await pickProjectFile(findText('storage.fileType'));
    if (picked === undefined) return;
    await openProjectFile({ storage, askHowToOpen, mergeSpot }, picked, choose).catch(
      fileProblems.showOpenProblem,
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
    </>
  );
  return {
    save: (way) => {
      const words = {
        untitled: findText('storage.untitled'),
        fileType: findText('storage.fileType'),
      };
      saveProjectFile(storage, words, way).catch(fileProblems.showSaveProblem);
    },
    open: () => void open(),
    dialogs,
  };
}
