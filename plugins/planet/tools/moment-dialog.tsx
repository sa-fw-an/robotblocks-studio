import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { TextBox } from './text-box';

// Long enough for a short note; a commit's first line reads best short.
const MOST_MESSAGE_CHARS = 100;

type MomentDialogProps = {
  api: PluginApi;
  projectTitle: string;
  // Save and go back, when it opened from the unsaved-changes question.
  isBeforeGoingBack: boolean;
  status: ReactNode;
  save: (message: string) => void;
  cancel: () => void;
};

/** Save this moment: a short note about what changed, which Time travel shows beside the moment. */
export function MomentDialog(props: MomentDialogProps): ReactNode {
  const { api, projectTitle, save, cancel } = props;
  const [message, setMessage] = useState('');
  const find = (key: string) => api.text.find(`momentDialog.${key}`);
  return (
    <DialogBox
      role="dialog"
      title={find('title')}
      confirm={{
        words: find(props.isBeforeGoingBack ? 'saveAndGo' : 'save'),
        press: () => {
          if (message.trim() !== '') save(message);
        },
      }}
      cancel={{ words: find('cancel'), press: cancel }}
    >
      <div className="planet-form">
        <p className="planet-quiet">{find('intro').replace('{title}', () => projectTitle)}</p>
        <TextBox
          label={find('message')}
          value={message}
          placeholder={find('hint')}
          change={setMessage}
          mostChars={MOST_MESSAGE_CHARS}
        />
        {props.status}
      </div>
    </DialogBox>
  );
}
