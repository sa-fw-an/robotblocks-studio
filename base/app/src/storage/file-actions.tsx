import type { ReactNode } from 'react';
import { listFileOpeners } from '@rbs/kernel';
import type { Registry } from '@rbs/kernel';
import type { FilesApi, Position } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';
import { fillWords } from '../window/language-files';
import type { OpenReport } from '../window/open-report';
import { openAnyFile } from './open-any-file';
import { OpenChoiceQuestion, openProjectBytes, useOpenChoice } from './open-choice';
import type { FileOpening, OpenQuestion } from './open-choice';
import { listOpenEndings, pickFileToOpen } from './pick-file';
import type { PickedFile } from './pick-file';
import type { ChooseForSameProject } from './project-files';
import { saveProjectFile } from './save-file';
import type { SaveWay } from './save-file';
import type { ProjectStorage } from './project-storage';
import { SameProjectDialog } from './same-project-question';
import { fileProblemText, useSameProjectChoice } from './use-my-projects';
import type { PendingChoice } from './use-my-projects';

/** Saving and opening files from anywhere in the window, like Ctrl/Cmd+S, Ctrl/Cmd+O and a dropped file. */
export type FileActions = {
  save: (way: SaveWay) => void;
  open: () => void;
  /** Opens a file the user already has in hand, like one dropped on the window. */
  openFile: (file: File) => void;
  /** Opens save file bytes a plugin hands over, for `api.files.openProject`. */
  openProject: FilesApi['openProject'];
  /** The questions these actions ask. Draw it somewhere in the window. */
  dialogs: ReactNode;
};

type FileActionsParts = {
  storage: ProjectStorage;
  findText: FindText;
  mergeSpot: () => Position;
  notifications: Pick<NotificationStore, 'notify'>;
  // The plugins' file openers open files that aren't our projects, and their own lines go in the open report.
  registry: Pick<Registry, 'fileOpeners'>;
  openReport: Pick<OpenReport, 'showPluginLines'>;
};

// A file that can't be opened says why, and a save that fails says so, as an error notification.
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

type OpeningQuestionsProps = {
  question: OpenQuestion | undefined;
  pendingChoice: PendingChoice | undefined;
  findText: FindText;
};

// "Replace or merge?" and "Replace it or keep both?", while one waits for an answer.
function OpeningQuestions({ question, pendingChoice, findText }: OpeningQuestionsProps) {
  return (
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
}

// True once replaced or merged. Cancel gives false, and an open that fails says why and gives false.
async function openPluginBytes(
  opening: FileOpening,
  file: { bytes: Uint8Array; title: string },
  choose: ChooseForSameProject,
  fileProblems: ReturnType<typeof makeFileProblems>,
): Promise<boolean> {
  const project = { ...file, handle: undefined };
  try {
    return (await openProjectBytes(opening, project, choose)) !== undefined;
  } catch (error) {
    fileProblems.showOpenProblem(error);
    return false;
  }
}

/** Saves the open project to a file, and opens any file through the same questions as My Projects. */
export function useFileActions(parts: FileActionsParts): FileActions {
  const { storage, findText, mergeSpot, openReport } = parts;
  const { question, askHowToOpen } = useOpenChoice(storage);
  const { pendingChoice, choose } = useSameProjectChoice();
  const fileProblems = makeFileProblems(parts);
  const openers = () => listFileOpeners(parts.registry);
  function openPicked(picked: PickedFile): void {
    const opening = { storage, askHowToOpen, mergeSpot, findText, openReport, openers: openers() };
    openAnyFile(opening, picked, choose).catch(fileProblems.showOpenProblem);
  }
  async function open(): Promise<void> {
    const endings = listOpenEndings(openers());
    const picked = await pickFileToOpen(findText('storage.openableFiles'), endings);
    if (picked !== undefined) openPicked(picked);
  }
  const dialogs = (
    <OpeningQuestions question={question} pendingChoice={pendingChoice} findText={findText} />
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
    openFile: (file) => {
      openPicked({ file, handle: undefined });
    },
    openProject: (file) =>
      openPluginBytes({ storage, askHowToOpen, mergeSpot }, file, choose, fileProblems),
    dialogs,
  };
}
