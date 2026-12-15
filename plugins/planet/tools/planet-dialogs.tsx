import type { ReactNode } from 'react';
import type { SharedProject, Version } from '../planet-answers';
import type { MyProject } from '../planet-memory';
import { AskDialog } from './ask-dialog';
import type { NamedProject } from './planet-tasks';
import { MomentDialog } from './moment-dialog';
import { ProjectViewer } from './project-viewer';
import { PublishDialog } from './publish-dialog';
import { TimeTravel } from './time-travel';
import type { Planet } from './use-planet';

/** What is open over Planet, if anything: a project up close, a question, or a form. */
export type Dialog =
  | { kind: 'viewer'; project: SharedProject }
  | { kind: 'publish'; target: MyProject | null }
  | { kind: 'moment'; target: MyProject }
  | { kind: 'history'; target: MyProject }
  | { kind: 'goBack'; target: MyProject; version: Version }
  | { kind: 'report'; project: NamedProject }
  | { kind: 'delete'; mine: MyProject };

/** What a dialog may do: open another one in its place, or close. */
export type DialogProps<Kind extends Dialog['kind']> = {
  planet: Planet;
  dialog: Extract<Dialog, { kind: Kind }>;
  ask: (dialog: Dialog | null) => void;
};

function PublishOrUpdate({ planet, dialog, ask }: DialogProps<'publish'>): ReactNode {
  const { api, memory } = planet;
  const openId = api.program.read().id;
  const isRemix = dialog.target === null && memory.remixOf?.project === openId;
  return (
    <PublishDialog
      api={api}
      startTitle={dialog.target?.title ?? api.program.read().title}
      isUpdate={dialog.target !== null}
      remixTitle={isRemix ? (memory.remixOf?.title ?? null) : null}
      publish={(form) => {
        ask(null);
        planet.publish(form, dialog.target);
      }}
      cancel={() => {
        ask(null);
      }}
    />
  );
}

// Going back with no changes since the last saved moment needs no question.
function GoBackQuestion({ planet, dialog, ask }: DialogProps<'goBack'>): ReactNode {
  const { target, version } = dialog;
  const message = version.message === '' ? planet.api.text.find('history.start') : version.message;
  return (
    <AskDialog
      api={planet.api}
      words="goBackDialog"
      fill={{ message }}
      confirm={() => {
        ask(null);
        planet.goBack(target, version.number);
      }}
      other={() => {
        ask({ kind: 'moment', target });
      }}
      cancel={() => {
        ask({ kind: 'history', target });
      }}
    />
  );
}

function Question({ planet, dialog, ask }: DialogProps<'report' | 'delete'>): ReactNode {
  const isReport = dialog.kind === 'report';
  const project = dialog.kind === 'report' ? dialog.project : dialog.mine;
  return (
    <AskDialog
      api={planet.api}
      words={isReport ? 'reportDialog' : 'deleteDialog'}
      fill={{ title: project.title }}
      confirm={() => {
        ask(null);
        if (dialog.kind === 'report') planet.report(dialog.project);
        else planet.remove(dialog.mine);
      }}
      cancel={() => {
        ask(null);
      }}
    />
  );
}

function Viewer({ planet, dialog, ask }: DialogProps<'viewer'>): ReactNode {
  return (
    <ProjectViewer
      planet={planet}
      project={dialog.project}
      close={() => {
        ask(null);
      }}
      askToReport={(project) => {
        ask({ kind: 'report', project });
      }}
    />
  );
}

function SaveMoment({ planet, dialog, ask }: DialogProps<'moment'>): ReactNode {
  return (
    <MomentDialog
      api={planet.api}
      projectTitle={dialog.target.title}
      save={(form) => {
        ask(null);
        planet.saveMoment(form, dialog.target);
      }}
      cancel={() => {
        ask(null);
      }}
    />
  );
}

function History({ planet, dialog, ask }: DialogProps<'history'>): ReactNode {
  return (
    <TimeTravel
      planet={planet}
      target={dialog.target}
      close={() => {
        ask(null);
      }}
      askToGoBack={(version) => {
        askToGoBack(planet, dialog.target, version, ask);
      }}
    />
  );
}

/** The dialog open over Planet now. */
export function PlanetDialog({ planet, dialog, ask }: DialogProps<Dialog['kind']>): ReactNode {
  switch (dialog.kind) {
    case 'viewer':
      return <Viewer planet={planet} dialog={dialog} ask={ask} />;
    case 'publish':
      return <PublishOrUpdate planet={planet} dialog={dialog} ask={ask} />;
    case 'moment':
      return <SaveMoment planet={planet} dialog={dialog} ask={ask} />;
    case 'history':
      return <History planet={planet} dialog={dialog} ask={ask} />;
    case 'goBack':
      return <GoBackQuestion planet={planet} dialog={dialog} ask={ask} />;
    default:
      return <Question planet={planet} dialog={dialog} ask={ask} />;
  }
}

// With changes not saved as a moment, it asks first; with none, it goes back at once.
function askToGoBack(
  planet: Planet,
  target: MyProject,
  version: Version,
  ask: DialogProps<'goBack'>['ask'],
): void {
  if (planet.state.hasUnsavedChanges(planet.api.program.read())) {
    ask({ kind: 'goBack', target, version });
    return;
  }
  ask(null);
  planet.goBack(target, version.number);
}
