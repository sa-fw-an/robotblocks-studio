import type { ReactNode } from 'react';
import { CurrentDetails, DetailsForm } from './details-dialog';
import type { DialogProps } from './planet-dialogs';
import { ProjectDialog } from './project-dialog';

type FormProps<Kind extends 'track' | 'share' | 'details'> = Omit<DialogProps<Kind>, 'showMaker'>;

// Track my project: its form starts with the open project's title.
function TrackForm({ planet, ask }: FormProps<'track'>): ReactNode {
  return (
    <ProjectDialog
      planet={planet}
      kind="track"
      start={{ title: planet.api.program.read().title, description: '', tags: [] }}
      send={(form) => {
        ask(null);
        planet.track(form);
      }}
      cancel={() => {
        ask(null);
      }}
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
  const { planet, dialog, ask } = props;
  const frame = frameOf(props);
  return (
    <CurrentDetails {...frame}>
      {(start) => (
        <ProjectDialog
          planet={planet}
          kind="share"
          start={start}
          send={(form) => {
            ask(null);
            planet.share(form, dialog.target);
          }}
          cancel={frame.cancel}
        />
      )}
    </CurrentDetails>
  );
}

// Edit details, starting with the words Planet has now.
function EditForm(props: FormProps<'details'>): ReactNode {
  const { planet, dialog, ask } = props;
  const frame = frameOf(props);
  return (
    <CurrentDetails {...frame}>
      {(start) => (
        <DetailsForm
          planet={planet}
          start={start}
          save={(details) => {
            ask(null);
            planet.changeDetails(details, dialog.target);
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
