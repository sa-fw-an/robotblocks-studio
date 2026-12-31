import type { ReactNode } from 'react';
import type { MyProject } from '../planet-memory';
import type { PlaylistSummary, PlaylistWords } from '../read-playlists';
import type { SharedProject } from '../read-projects';
import { AccountDialog } from './account-dialog';
import { ChangePasswordDialog, DeleteAccountDialog } from './account-forms';
import { removeDraftTask, removeWaitingTask } from './draft-tasks';
import { reportTask } from './explore-tasks';
import type { NamedProject } from './explore-tasks';
import { MomentDialog } from './moment-dialog';
import { idOf } from './moments';
import type { Moment } from './moments';
import { wordsOf } from './moment-row';
import { offerTask } from './offer-tasks';
import { isAboutPlaylist, PlaylistDialog } from './playlist-dialogs';
import { ProjectForm } from './project-forms';
import { deleteTask, hideTask } from './project-tasks';
import { ProjectViewer } from './project-viewer';
import { QuestionDialog, ReportDialog } from './question-dialogs';
import type { Question } from './question-dialogs';
import { TutorialDialog } from './tutorial-dialog';
import { useFormTask } from './use-form-task';
import type { Planet } from './use-planet';
import { clearChangesTask, goBackTask, saveMomentTask } from './version-tasks';

/** One project up close. From a playlist, `among` is all its projects, to go to the next one. */
type ViewerDialog = {
  kind: 'viewer';
  project: SharedProject;
  among?: readonly SharedProject[];
};

/** What is open over Planet, if anything: a project up close, a question, a form, or How it works. */
export type Dialog =
  | ViewerDialog
  | { kind: 'track' }
  | { kind: 'share'; target: MyProject }
  | { kind: 'details'; target: MyProject }
  | { kind: 'hide'; target: MyProject }
  | { kind: 'delete'; target: MyProject }
  // `then` is the moment to go back to once it is saved, from the unsaved-changes question.
  | { kind: 'moment'; target: MyProject; then: Moment | null }
  | { kind: 'goBack'; target: MyProject; moment: Moment }
  | { kind: 'clear'; target: MyProject; here: Moment }
  // Without a moment, the whole project waits, and goes.
  | { kind: 'remove'; target: MyProject; moment: Moment | null }
  | { kind: 'report'; project: NamedProject }
  | { kind: 'offer'; target: MyProject }
  // A new playlist has no id yet. `start` is what its boxes start with.
  | { kind: 'playlistWords'; playlistId: string | null; start: PlaylistWords }
  // `from` is the project up close it was opened from, which comes back after it.
  | { kind: 'addToPlaylist'; from: ViewerDialog }
  | { kind: 'deletePlaylist'; playlist: PlaylistSummary }
  | { kind: 'reportPlaylist'; playlist: PlaylistSummary }
  | { kind: 'tutorial' }
  | { kind: 'account' }
  | { kind: 'changePassword' }
  | { kind: 'deleteAccount' };

/** What a dialog may do: open another one in its place, or close. */
export type DialogProps<Kind extends Dialog['kind']> = {
  planet: Planet;
  dialog: Extract<Dialog, { kind: Kind }>;
  ask: (dialog: Dialog | null) => void;
  // Shows one maker's projects on the Planet page.
  showMaker: (username: string) => void;
};

type OwnProps<Kind extends Dialog['kind']> = Omit<DialogProps<Kind>, 'showMaker'>;

function SaveMoment({ planet, dialog, ask }: OwnProps<'moment'>): ReactNode {
  const { target, then } = dialog;
  const { api, parts } = planet;
  const close = () => {
    ask(null);
  };
  const { status, send } = useFormTask(planet, close);
  const save = (message: string) => {
    const project = api.program.read();
    const goBack = then === null ? undefined : () => goBackTask(parts, target, then, project);
    send(() => saveMomentTask(parts, message, target), goBack);
  };
  return (
    <MomentDialog
      api={api}
      projectTitle={target.title}
      isBeforeGoingBack={then !== null}
      status={status}
      save={save}
      cancel={close}
    />
  );
}

type QuestionKind = 'hide' | 'delete' | 'goBack' | 'clear' | 'offer';

// Without a moment, the whole waiting project goes.
function removeQuestion(
  planet: Planet,
  { target, moment }: OwnProps<'remove'>['dialog'],
): Question {
  const { parts } = planet;
  if (moment === null) {
    const fill = { message: target.title };
    return { words: 'removeProjectDialog', fill, task: () => removeWaitingTask(parts, target) };
  }
  const fill = { message: wordsOf(planet, moment) };
  return { words: 'removeDialog', fill, task: () => removeDraftTask(parts, target, idOf(moment)) };
}

function questionOf({ planet, dialog, ask }: OwnProps<QuestionKind>): Question {
  const { parts } = planet;
  const { target } = dialog;
  const { title } = target;
  switch (dialog.kind) {
    case 'hide':
      return { words: 'hideDialog', fill: { title }, task: () => hideTask(parts, target) };
    case 'delete':
      return {
        words: 'deleteProjectDialog',
        fill: { title },
        task: () => deleteTask(parts, target),
      };
    case 'goBack':
      return {
        words: 'goBackDialog',
        fill: { message: wordsOf(planet, dialog.moment) },
        task: () => goBackTask(parts, target, dialog.moment),
        other: () => {
          ask({ kind: 'moment', target, then: dialog.moment });
        },
      };
    case 'clear':
      return {
        words: 'clearDialog',
        fill: { message: wordsOf(planet, dialog.here) },
        task: () => clearChangesTask(parts, target, dialog.here),
      };
    case 'offer':
      return {
        words: 'offerDialog',
        fill: { title: target.remixedFrom?.title ?? '' },
        task: () => offerTask(parts, target),
        isSafe: true,
      };
  }
}

function Tutorial({ planet, ask }: OwnProps<'tutorial'>): ReactNode {
  const close = () => {
    ask(null);
    planet.state.remember((memory) => ({ ...memory, hasSeenTutorial: true }));
  };
  return <TutorialDialog api={planet.api} close={close} />;
}

// The dialogs that ask before one task with a project of mine or someone else's.
type TaskKind = QuestionKind | 'moment' | 'remove' | 'report';

function TaskDialog({ planet, dialog, ask }: OwnProps<TaskKind>): ReactNode {
  switch (dialog.kind) {
    case 'moment':
      return <SaveMoment planet={planet} dialog={dialog} ask={ask} />;
    case 'report':
      return (
        <ReportDialog
          planet={planet}
          ask={ask}
          words="reportDialog"
          title={dialog.project.title}
          report={(reason) => reportTask(planet.parts, dialog.project, reason)}
        />
      );
    case 'remove':
      return <QuestionDialog planet={planet} ask={ask} question={removeQuestion(planet, dialog)} />;
    default:
      return (
        <QuestionDialog planet={planet} ask={ask} question={questionOf({ planet, dialog, ask })} />
      );
  }
}

function Viewer({ planet, dialog, ask, showMaker }: DialogProps<'viewer'>): ReactNode {
  return (
    <ProjectViewer
      planet={planet}
      project={dialog.project}
      among={dialog.among ?? []}
      showOther={(project) => {
        ask({ ...dialog, project });
      }}
      addToPlaylist={() => {
        ask({ kind: 'addToPlaylist', from: dialog });
      }}
      close={() => {
        ask(null);
      }}
      askToReport={() => {
        ask({ kind: 'report', project: dialog.project });
      }}
      showMaker={(username) => {
        ask(null);
        showMaker(username);
      }}
    />
  );
}

/** The dialog open over Planet now. */
export function PlanetDialog(props: DialogProps<Dialog['kind']>): ReactNode {
  const { planet, dialog, ask } = props;
  if (isAboutPlaylist(dialog)) return <PlaylistDialog planet={planet} dialog={dialog} ask={ask} />;
  switch (dialog.kind) {
    case 'viewer':
      return <Viewer {...props} dialog={dialog} />;
    case 'track':
    case 'share':
    case 'details':
      return <ProjectForm planet={planet} dialog={dialog} ask={ask} />;
    case 'tutorial':
      return <Tutorial planet={planet} dialog={dialog} ask={ask} />;
    case 'account':
      return <AccountDialog planet={planet} ask={ask} />;
    case 'changePassword':
      return <ChangePasswordDialog planet={planet} ask={ask} />;
    case 'deleteAccount':
      return <DeleteAccountDialog planet={planet} ask={ask} />;
    default:
      return <TaskDialog planet={planet} dialog={dialog} ask={ask} />;
  }
}
