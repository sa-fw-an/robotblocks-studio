import type { ReactNode } from 'react';
import type { MyProject } from '../planet-memory';
import type { SharedProject } from '../read-projects';
import { AskDialog } from './ask-dialog';
import type { NamedProject } from './explore-tasks';
import { MomentDialog } from './moment-dialog';
import type { Moment } from './moments';
import { wordsOf } from './moment-row';
import { ProjectDialog } from './project-dialog';
import { ProjectViewer } from './project-viewer';
import { TutorialDialog } from './tutorial-dialog';
import type { Planet } from './use-planet';
import { WordsDialog } from './words-dialog';

/** What is open over Planet, if anything: a project up close, a question, a form, or How it works. */
export type Dialog =
  | { kind: 'viewer'; project: SharedProject }
  | { kind: 'track' }
  | { kind: 'share'; target: MyProject }
  // `then` is the moment to go back to once it is saved, from the unsaved-changes question.
  | { kind: 'moment'; target: MyProject; then: Moment | null }
  | { kind: 'goBack'; target: MyProject; moment: Moment }
  | { kind: 'clear'; target: MyProject; here: Moment }
  | { kind: 'report'; project: NamedProject }
  | { kind: 'branch'; target: MyProject }
  | { kind: 'offer'; target: MyProject }
  | { kind: 'tutorial' };

/** What a dialog may do: open another one in its place, or close. */
export type DialogProps<Kind extends Dialog['kind']> = {
  planet: Planet;
  dialog: Extract<Dialog, { kind: Kind }>;
  ask: (dialog: Dialog | null) => void;
};

// Fits a branch name GitHub takes, and a short reason for a report.
const MOST_BRANCH_CHARS = 40;
const MOST_REASON_CHARS = 300;

function FormDialog({ planet, dialog, ask }: DialogProps<'track' | 'share'>): ReactNode {
  const isShare = dialog.kind === 'share';
  return (
    <ProjectDialog
      planet={planet}
      kind={dialog.kind}
      startTitle={isShare ? dialog.target.title : planet.api.program.read().title}
      send={(form) => {
        ask(null);
        if (dialog.kind === 'share') planet.share(form, dialog.target);
        else planet.track(form);
      }}
      cancel={() => {
        ask(null);
      }}
    />
  );
}

function SaveMoment({ planet, dialog, ask }: DialogProps<'moment'>): ReactNode {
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

function GoBackQuestion({ planet, dialog, ask }: DialogProps<'goBack'>): ReactNode {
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

function SimpleQuestion({ planet, dialog, ask }: DialogProps<'clear' | 'offer'>): ReactNode {
  const isClear = dialog.kind === 'clear';
  const fill: Record<string, string> = isClear
    ? { message: wordsOf(planet, dialog.here) }
    : { title: dialog.target.remixedFrom?.title ?? '' };
  return (
    <AskDialog
      api={planet.api}
      words={isClear ? 'clearDialog' : 'offerDialog'}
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

function AskWords({ planet, dialog, ask }: DialogProps<'report' | 'branch'>): ReactNode {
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

function Tutorial({ planet, ask }: DialogProps<'tutorial'>): ReactNode {
  const close = () => {
    ask(null);
    planet.state.remember((memory) => ({ ...memory, hasSeenTutorial: true }));
  };
  return <TutorialDialog api={planet.api} close={close} />;
}

/** The dialog open over Planet now. */
export function PlanetDialog({ planet, dialog, ask }: DialogProps<Dialog['kind']>): ReactNode {
  switch (dialog.kind) {
    case 'viewer':
      return (
        <ProjectViewer
          planet={planet}
          project={dialog.project}
          close={() => {
            ask(null);
          }}
          askToReport={() => {
            ask({ kind: 'report', project: dialog.project });
          }}
        />
      );
    case 'track':
    case 'share':
      return <FormDialog planet={planet} dialog={dialog} ask={ask} />;
    case 'moment':
      return <SaveMoment planet={planet} dialog={dialog} ask={ask} />;
    case 'goBack':
      return <GoBackQuestion planet={planet} dialog={dialog} ask={ask} />;
    case 'clear':
    case 'offer':
      return <SimpleQuestion planet={planet} dialog={dialog} ask={ask} />;
    case 'report':
    case 'branch':
      return <AskWords planet={planet} dialog={dialog} ask={ask} />;
    default:
      return <Tutorial planet={planet} dialog={dialog} ask={ask} />;
  }
}
