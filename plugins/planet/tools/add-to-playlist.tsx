import { useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import { SIGN_IN } from '../planet-request';
import type { Answer } from '../planet-request';
import { changePlaylist, listMyPlaylists, makePlaylist } from '../playlist-calls';
import type { PlaylistChange } from '../playlist-calls';
import type { PlaylistSummary } from '../read-playlists';
import { askAfterSignIn } from './ask-after-sign-in';
import { FormStatus } from './form-status';
import type { DialogProps } from './planet-dialogs';
import { MOST_TITLE_CHARS } from './project-dialog';
import { useAsked } from './use-asked';
import type { Planet } from './use-planet';
import { callSignedIn, useSending } from './use-sending';

type AddProps = Omit<DialogProps<'addToPlaylist'>, 'showMaker'>;

type NewNameProps = { planet: Planet; make: (name: string, whenMade: () => void) => void };

// A box for a new playlist's name, and a button beside it. Enter makes it too, and does not close the dialog.
function NewName({ planet, make }: NewNameProps): ReactNode {
  const [typed, setTyped] = useState('');
  const find = (key: string) => planet.api.text.find(`addDialog.${key}`);
  const name = typed.trim();
  const makeTyped = () => {
    if (name === '') return;
    make(name, () => {
      setTyped('');
    });
  };
  const makeOnEnter = (event: KeyboardEvent) => {
    // While an input method builds a word, Enter picks the word instead.
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    makeTyped();
  };
  return (
    <div className="planet-field">
      <span className="planet-label">{find('new')}</span>
      <div className="planet-tag-add">
        <input
          type="text"
          value={typed}
          aria-label={find('newName')}
          placeholder={find('newName')}
          maxLength={MOST_TITLE_CHARS}
          onKeyDown={makeOnEnter}
          onChange={(event) => {
            setTyped(event.target.value);
          }}
        />
        <button type="button" className="planet-button" disabled={name === ''} onClick={makeTyped}>
          {find('make')}
        </button>
      </div>
    </div>
  );
}

type ChecksProps = {
  playlists: readonly PlaylistSummary[];
  label: string;
  isChecked: (playlist: PlaylistSummary) => boolean;
  toggle: (playlist: PlaylistSummary) => void;
};

function PlaylistChecks({ playlists, label, isChecked, toggle }: ChecksProps): ReactNode {
  if (playlists.length === 0) return null;
  // By name: the server puts the last changed first, so each check would move a row under the pointer.
  const byName = [...playlists].sort((one, other) => one.name.localeCompare(other.name));
  return (
    <div className="planet-checks" role="group" aria-label={label}>
      {byName.map((playlist) => (
        <label key={playlist.id}>
          <input
            type="checkbox"
            checked={isChecked(playlist)}
            onChange={() => {
              toggle(playlist);
            }}
          />
          <span>{playlist.name}</span>
        </label>
      ))}
    </div>
  );
}

// Calls the server as the signed-in person. When a session ended, it asks to sign in, then this dialog opens again.
function useAsOwner({ planet, dialog, ask }: AddProps) {
  return async <Value,>(
    call: (token: string) => Promise<Answer<Value>>,
  ): Promise<Answer<Value>> => {
    const answer = await callSignedIn(planet, call);
    if (!answer.isOk && answer.problem === SIGN_IN) askAfterSignIn(planet, ask, dialog);
    return answer;
  };
}

// A check shows at once and its change waits in line, so ticking several quickly loses none. A refused one goes back.
function useChecks(props: AddProps, setProblem: (problem: string | null) => void) {
  const { server, state } = props.planet;
  const { repoName } = props.dialog.from.project;
  const asOwner = useAsOwner(props);
  const [pressed, setPressed] = useState<Record<string, boolean>>({});
  const line = useRef(Promise.resolve());
  const send = async (id: string, isIn: boolean) => {
    const change: PlaylistChange = { kind: isIn ? 'add' : 'remove', repoName };
    const answer = await asOwner((token) => changePlaylist(server, { id, change }, token));
    if (answer.isOk) {
      state.notePlaylistChange();
      return;
    }
    setPressed((now) => ({ ...now, [id]: !isIn }));
    setProblem(answer.problem);
    // The dialog may be closed by now, and the page still says it.
    props.planet.say(answer.problem);
  };
  const isChecked = ({ id, hasProject }: PlaylistSummary) => pressed[id] ?? hasProject;
  const toggle = (playlist: PlaylistSummary) => {
    const isIn = !isChecked(playlist);
    setProblem(null);
    setPressed((now) => ({ ...now, [playlist.id]: isIn }));
    line.current = line.current.then(() => send(playlist.id, isIn));
  };
  return { isChecked, toggle };
}

// Makes a playlist with the project in it. A name that is taken stays in its box, to change.
function useNewPlaylist(props: AddProps) {
  const { server, state } = props.planet;
  const { repoName } = props.dialog.from.project;
  const asOwner = useAsOwner(props);
  const sending = useSending();
  const make = (name: string, whenMade: () => void) => {
    const makeAndAdd = async (token: string) => {
      const made = await makePlaylist(server, { name, description: '' }, token);
      if (!made.isOk) return made;
      whenMade();
      const change: PlaylistChange = { kind: 'add', repoName };
      const added = await changePlaylist(server, { id: made.value.id, change }, token);
      state.notePlaylistChange();
      return added;
    };
    void sending.send(
      () => asOwner(makeAndAdd),
      () => undefined,
    );
  };
  return { ...sending, make };
}

/** Add to playlist: the person's playlists, each with a check when the project is in it, and a new one by its name. */
export function AddToPlaylist(props: AddProps): ReactNode {
  const { planet, dialog, ask } = props;
  const { project } = dialog.from;
  const [checkProblem, setCheckProblem] = useState<string | null>(null);
  const { isChecked, toggle } = useChecks(props, setCheckProblem);
  const { problem, isSending, make } = useNewPlaylist(props);
  const asOwner = useAsOwner(props);
  const { answer: list } = useAsked(planet, project.repoName, () =>
    asOwner((token) => listMyPlaylists(planet.server, token, project.repoName)),
  );
  const find = (key: string) => planet.api.text.find(`addDialog.${key}`);
  const listProblem = list?.isOk === false ? list.problem : null;
  const done = () => {
    ask(dialog.from);
  };
  return (
    <DialogBox role="dialog" title={find('title')} confirm={{ words: find('done'), press: done }}>
      <div className="planet-form">
        <p className="planet-quiet">{find('body').replace('{title}', () => project.title)}</p>
        {list?.isOk === true && (
          <>
            <PlaylistChecks
              playlists={list.value}
              label={find('title')}
              isChecked={isChecked}
              toggle={toggle}
            />
            <NewName planet={planet} make={make} />
          </>
        )}
        <FormStatus
          api={planet.api}
          problem={problem ?? checkProblem ?? listProblem}
          isSending={isSending || list === null}
        />
      </div>
    </DialogBox>
  );
}
