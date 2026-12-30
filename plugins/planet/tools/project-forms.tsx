import type { ReactNode } from 'react';
import { readToken } from '../own-projects';
import { CurrentDetails, DetailsForm } from './details-dialog';
import type { DialogProps } from './planet-dialogs';
import { ProjectDialog } from './project-dialog';
import { changeDetailsTask, shareTask, trackTask } from './project-tasks';
import { useFormTask } from './use-form-task';

type FormProps<Kind extends 'track' | 'share' | 'details'> = Omit<DialogProps<Kind>, 'showMaker'>;

// Track my project: its form starts with the open project's title.
function TrackForm({ planet, ask }: FormProps<'track'>): ReactNode {
  const close = () => {
    ask(null);
  };
  const { status, send } = useFormTask(planet, close);
  return (
    <ProjectDialog
      planet={planet}
      kind="track"
      readProject={() => Promise.resolve(planet.api.program.read())}
      start={{ title: planet.api.program.read().title, description: '', tags: [] }}
      status={status}
      send={(form) => {
        send(() => trackTask(planet.parts, form));
      }}
      cancel={close}
    />
  );
}

type FrameParts = Pick<FormProps<'share'>, 'planet' | 'ask'> & {
  dialog: FormProps<'share'>['dialog'] | FormProps<'details'>['dialog'];
};

// What the frame round both forms needs: whose words to fetch, and what to do when the session ended.
function frameOf({ planet, dialog, ask }: FrameParts) {
  return {
    planet,
    target: dialog.target,
    title: planet.api.text.find(`${dialog.kind}Dialog.title`),
    cancel: () => {
      ask(null);
    },
    signIn: () => {
      ask(null);
      planet.state.askToSignIn(() => {
        ask(dialog);
        return Promise.resolve('done.signedIn');
      });
    },
  };
}

// Share on Planet. Like Edit details, it starts with the words Planet has now, so neither loses what the other wrote.
function ShareForm(props: FormProps<'share'>): ReactNode {
  const { planet, dialog } = props;
  const frame = frameOf(props);
  const { status, send } = useFormTask(planet, frame.cancel);
  const { api, server, state } = planet;
  // Others get the newest saved moment, whatever project is open here.
  const readProject = () =>
    state.sharedBlocks.read({ api, server, token: readToken(state) }, dialog.target.repoName);
  const open = api.program.read();
  const hasChanges = open.id === dialog.target.project && state.hasUnsavedChanges(open);
  return (
    <CurrentDetails {...frame}>
      {(start) => (
        <ProjectDialog
          planet={planet}
          kind="share"
          start={start}
          readProject={readProject}
          note={hasChanges ? api.text.find('shareDialog.unsaved') : undefined}
          status={status}
          send={(form) => {
            send(() => shareTask(planet.parts, form, dialog.target));
          }}
          cancel={frame.cancel}
        />
      )}
    </CurrentDetails>
  );
}

// Edit details, starting with the words Planet has now.
function EditForm(props: FormProps<'details'>): ReactNode {
  const { planet, dialog } = props;
  const frame = frameOf(props);
  const { status, send } = useFormTask(planet, frame.cancel);
  return (
    <CurrentDetails {...frame}>
      {(start) => (
        <DetailsForm
          planet={planet}
          start={start}
          status={status}
          save={(details) => {
            send(() => changeDetailsTask(planet.parts, details, dialog.target));
          }}
          cancel={frame.cancel}
        />
      )}
    </CurrentDetails>
  );
}

/** The form for a project's title, description and tags: to track it, to share it, or to change them. */
export function ProjectForm({
  planet,
  dialog,
  ask,
}: FormProps<'track' | 'share' | 'details'>): ReactNode {
  switch (dialog.kind) {
    case 'track':
      return <TrackForm planet={planet} dialog={dialog} ask={ask} />;
    case 'share':
      return <ShareForm planet={planet} dialog={dialog} ask={ask} />;
    default:
      return <EditForm planet={planet} dialog={dialog} ask={ask} />;
  }
}
