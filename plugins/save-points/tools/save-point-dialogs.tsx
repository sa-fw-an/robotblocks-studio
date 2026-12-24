import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';

// Plenty for a name; a longer one would push the other save points out of sight.
const MOST_NAME_CHARS = 100;

type NameDialogProps = {
  api: PluginApi;
  title: string;
  name: string;
  done: (name: string) => void;
  cancel: () => void;
};

/** Asks for a save point's name, with a text box that starts with `name`. An empty box keeps that name. */
export function NameDialog({ api, title, name, done, cancel }: NameDialogProps): ReactNode {
  const [typed, setTyped] = useState(name);
  const inputId = useId();
  return (
    <DialogBox
      role="dialog"
      title={title}
      confirm={{
        words: api.text.find('save'),
        press: () => {
          done(typed.trim() === '' ? name : typed.trim());
        },
      }}
      cancel={{ words: api.text.find('cancel'), press: cancel }}
    >
      <label htmlFor={inputId}>{api.text.find('nameLabel')}</label>
      <input
        id={inputId}
        value={typed}
        maxLength={MOST_NAME_CHARS}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
      />
    </DialogBox>
  );
}

type DeleteDialogProps = { api: PluginApi; name: string; done: () => void; cancel: () => void };

/** Asks before a save point goes for good: deleting one can't be undone. */
export function DeleteDialog({ api, name, done, cancel }: DeleteDialogProps): ReactNode {
  return (
    <DialogBox
      role="alertdialog"
      title={api.text.find('deleteTitle')}
      confirm={{ words: api.text.find('delete'), press: done }}
      cancel={{ words: api.text.find('cancel'), press: cancel }}
      isDestructive
    >
      <p>{api.text.find('deleteQuestion').replace('{name}', () => name)}</p>
    </DialogBox>
  );
}
