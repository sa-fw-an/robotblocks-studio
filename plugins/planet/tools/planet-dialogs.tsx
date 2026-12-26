import type { ReactNode } from 'react';
import type { MyProject } from '../planet-memory';
import type { PlaylistSummary, PlaylistWords } from '../read-playlists';
import type { SharedProject } from '../read-projects';
import { AccountDialog } from './account-dialog';
import { ChangePasswordDialog, DeleteAccountDialog } from './account-forms';
import { AskDialog } from './ask-dialog';
import type { NamedProject } from './explore-tasks';
import { MomentDialog } from './moment-dialog';
import { idOf } from './moments';
import type { Moment } from './moments';
import { wordsOf } from './moment-row';
import { isAboutPlaylist, PlaylistDialog } from './playlist-dialogs';
import { ProjectForm } from './project-forms';
import { ProjectViewer } from './project-viewer';
import { TutorialDialog } from './tutorial-dialog';
import type { Planet } from './use-planet';
import { MOST_REASON_CHARS, WordsDialog } from './words-dialog';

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
  | { kind: 'branch'; target: MyProject }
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

// Fits a branch name GitHub takes.
const MOST_BRANCH_CHARS = 40;

function SaveMoment({ planet, dialog, ask }: OwnProps<'moment'>): ReactNode {
  const { target, then } = dialog;
  return (
    <MomentDialog
      api={planet.api}
      projectTitle={target.title}
      isBeforeGoingBack={then !== null}
      save={(message) => {
        ask(null);
        if (then === null) planet.saveMoment(message, target);
        else planet.saveThenGoBack(message, target, then);
      }}
      cancel={() => {
        ask(null);
      }}
    />
  );
}

function GoBackQuestion({ planet, dialog, ask }: OwnProps<'goBack'>): ReactNode {
  const { target, moment } = dialog;
  return (
    <AskDialog
      api={planet.api}
      words="goBackDialog"
      fill={{ message: wordsOf(planet, moment) }}
      confirm={() => {
        ask(null);
        planet.goBack(target, moment);
      }}
      other={() => {
        ask({ kind: 'moment', target, then: moment });
      }}
      cancel={() => {
        ask(null);
      }}
    />
  );
}

function SimpleQuestion({ planet, dialog, ask }: OwnProps<'clear' | 'offer'>): ReactNode {
  const isClear = dialog.kind === 'clear';
  const fill: Record<string, string> = isClear
    ? { message: wordsOf(planet, dialog.here) }
    : { title: dialog.target.remixedFrom?.title ?? '' };
  return (
    <AskDialog
      api={planet.api}
      words={isClear ? 'clearDialog' : 'offerDialog'}
      isSafe={!isClear}
      fill={fill}
      confirm={() => {
        ask(null);
        if (dialog.kind === 'clear') planet.clearChanges(dialog.target, dialog.here);
        else planet.offer(dialog.target);
      }}
      cancel={() => {
        ask(null);
      }}
    />
  );
}

function RemoveQuestion({ planet, dialog, ask }: OwnProps<'remove'>): ReactNode {
  const { target, moment } = dialog;
  return (
    <AskDialog
      api={planet.api}
      words={moment === null ? 'removeProjectDialog' : 'removeDialog'}
      fill={{ message: moment === null ? target.title : wordsOf(planet, moment) }}
      confirm={() => {
        ask(null);
        if (moment === null) planet.removeWaiting(target);
        else planet.removeDraft(target, idOf(moment));
      }}
      cancel={() => {
        ask(null);
      }}
    />
  );
}

// Before a project is taken off Planet: from everyone else, or for good.
function TakeOffQuestion({ planet, dialog, ask }: OwnProps<'hide' | 'delete'>): ReactNode {
  const isHide = dialog.kind === 'hide';
  return (
    <AskDialog
      api={planet.api}
      words={isHide ? 'hideDialog' : 'deleteProjectDialog'}
      fill={{ title: dialog.target.title }}
      confirm={() => {
        ask(null);
        if (isHide) planet.hide(dialog.target);
        else planet.deleteProject(dialog.target);
      }}
      cancel={() => {
        ask(null);
      }}
    />
  );
}

function AskWords({ planet, dialog, ask }: OwnProps<'report' | 'branch'>): ReactNode {
  const isReport = dialog.kind === 'report';
  const find = (key: string) => planet.api.text.find(key);
  const box = isReport
    ? { label: find('reportDialog.reason'), mostChars: MOST_REASON_CHARS, isNeeded: false }
    : {
        label: find('branchDialog.name'),
        hint: find('branchDialog.hint'),
        mostChars: MOST_BRANCH_CHARS,
        isNeeded: true,
      };
  return (
    <WordsDialog
      api={planet.api}
      words={isReport ? 'reportDialog' : 'branchDialog'}
      box={box}
      title={isReport ? dialog.project.title : dialog.target.title}
      confirm={(typed) => {
        ask(null);
        if (dialog.kind === 'report') planet.report(dialog.project, typed);
        else planet.branch(dialog.target, typed);
      }}
      cancel={() => {
        ask(null);
      }}
    />
  );
}

function Tutorial({ planet, ask }: OwnProps<'tutorial'>): ReactNode {
  const close = () => {
    ask(null);
    planet.state.remember((memory) => ({ ...memory, hasSeenTutorial: true }));
  };
  return <TutorialDialog api={planet.api} close={close} />;
}

// The dialogs that ask before one task with a project of mine or someone else's.
type TaskKind =
  'hide' | 'delete' | 'moment' | 'goBack' | 'clear' | 'remove' | 'offer' | 'report' | 'branch';

function TaskDialog({ planet, dialog, ask }: OwnProps<TaskKind>): ReactNode {
  switch (dialog.kind) {
    case 'hide':
    case 'delete':
      return <TakeOffQuestion planet={planet} dialog={dialog} ask={ask} />;
    case 'moment':
      return <SaveMoment planet={planet} dialog={dialog} ask={ask} />;
    case 'goBack':
      return <GoBackQuestion planet={planet} dialog={dialog} ask={ask} />;
    case 'remove':
      return <RemoveQuestion planet={planet} dialog={dialog} ask={ask} />;
    case 'clear':
    case 'offer':
      return <SimpleQuestion planet={planet} dialog={dialog} ask={ask} />;
    default:
      return <AskWords planet={planet} dialog={dialog} ask={ask} />;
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
