import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { PicturePreview, usePicture } from './stage-picture';
import { TextBox } from './text-box';
import type { MomentForm } from './version-tasks';

// Matches what the server takes, so the box stops the person before the server would.
const MOST_MESSAGE_CHARS = 100;

type MomentDialogProps = {
  api: PluginApi;
  projectTitle: string;
  save: (form: MomentForm) => void;
  cancel: () => void;
};

/** Save this moment: a short line about what changed, and a new picture of the stage. */
export function MomentDialog({ api, projectTitle, save, cancel }: MomentDialogProps): ReactNode {
  const [message, setMessage] = useState('');
  const picture = usePicture(api);
  const isReady = picture.kind === 'made' && message.trim() !== '';
  const find = (key: string) => api.text.find(`momentDialog.${key}`);
  return (
    <DialogBox
      role="dialog"
      title={find('title')}
      confirm={{
        words: find('save'),
        press: () => {
          if (isReady) save({ message, thumbnail: picture.thumbnail });
        },
      }}
      cancel={{ words: find('cancel'), press: cancel }}
    >
      <div className="planet-form">
        <p className="planet-quiet">{find('intro').replace('{title}', projectTitle)}</p>
        <TextBox
          label={find('message')}
          value={message}
          placeholder={find('hint')}
          change={setMessage}
          mostChars={MOST_MESSAGE_CHARS}
        />
        <PicturePreview api={api} picture={picture} />
      </div>
    </DialogBox>
  );
}
