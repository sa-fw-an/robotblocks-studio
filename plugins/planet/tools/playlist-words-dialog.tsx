import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import { SIGN_IN } from '../planet-request';
import { changePlaylist, makePlaylist } from '../playlist-calls';
import type { PlaylistWords } from '../read-playlists';
import { askAfterSignIn } from './ask-after-sign-in';
import { FormStatus } from './form-status';
import type { DialogProps } from './planet-dialogs';
import { DescriptionBox, MOST_TITLE_CHARS } from './project-dialog';
import { TextBox } from './text-box';
import { callSignedIn, useSending } from './use-sending';

type WordsProps = Omit<DialogProps<'playlistWords'>, 'showMaker'>;

// Sends the words, and keeps the form open until the server takes them.
function useSaving({ planet, dialog, ask }: WordsProps) {
  const { server, state } = planet;
  const { playlistId } = dialog;
  const { problem, isSending, send, setProblem } = useSending();
  const call = async (words: PlaylistWords) => {
    const answer = await callSignedIn(planet, (token) =>
      playlistId === null
        ? makePlaylist(server, words, token)
        : changePlaylist(server, { id: playlistId, change: { kind: 'change', ...words } }, token),
    );
    if (!answer.isOk && answer.problem === SIGN_IN) {
      // The words typed come back once the person has signed in.
      askAfterSignIn(planet, ask, { ...dialog, start: words });
    }
    return answer;
  };
  const save = (words: PlaylistWords) => {
    if (words.name === '') {
      setProblem('problems.emptyBox');
      return;
    }
    void send(
      () => call(words),
      (saved) => {
        ask(null);
        state.notePlaylistChange();
        if (playlistId === null) state.showPlaylist(saved.id);
      },
    );
  };
  return { problem, isSending, save };
}

/** A playlist's name and description: for a new one, which opens once it is made, or to change one. */
export function PlaylistWordsDialog(props: WordsProps): ReactNode {
  const { planet, dialog, ask } = props;
  const [name, setName] = useState(dialog.start.name);
  const [description, setDescription] = useState(dialog.start.description);
  const { problem, isSending, save } = useSaving(props);
  const find = (key: string) => planet.api.text.find(`playlistDialog.${key}`);
  const kind = dialog.playlistId === null ? 'new' : 'edit';
  return (
    <DialogBox
      role="dialog"
      title={find(`${kind}Title`)}
      confirm={{
        words: find(`${kind}Confirm`),
        press: () => {
          save({ name: name.trim(), description: description.trim() });
        },
      }}
      cancel={{
        words: find('cancel'),
        press: () => {
          ask(null);
        },
      }}
    >
      <div className="planet-form">
        {kind === 'new' && <p className="planet-quiet">{find('intro')}</p>}
        <TextBox label={find('name')} value={name} change={setName} mostChars={MOST_TITLE_CHARS} />
        <DescriptionBox label={find('description')} value={description} change={setDescription} />
        <FormStatus api={planet.api} problem={problem} isSending={isSending} />
      </div>
    </DialogBox>
  );
}
