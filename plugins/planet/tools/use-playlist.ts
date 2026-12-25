import { useRef } from 'react';
import { readToken } from '../own-projects';
import { SIGN_IN } from '../planet-request';
import { changePlaylist, fetchPlaylist } from '../playlist-calls';
import type { PlaylistChange } from '../playlist-calls';
import type { Playlist } from '../read-playlists';
import { useAsked } from './use-asked';
import type { Planet } from './use-planet';
import { callSignedIn } from './use-sending';

/** Works a change out from the playlist as it is by then, or gives undefined when nothing is left to change. */
type PlanChange = (now: Playlist) => PlaylistChange | undefined;

/** The change that puts a project at a place in the list, counted from 0, or undefined when it can't go there. */
export function moveTo(
  { projects }: Playlist,
  repoName: string,
  place: number,
): PlaylistChange | undefined {
  const others = projects.filter((project) => project.repoName !== repoName);
  if (others.length === projects.length || place < 0 || place > others.length) return undefined;
  return { kind: 'move', repoName, before: others[place]?.repoName };
}

/** One playlist as the server has it, and `change` for its maker. Quick presses wait in line, each worked out from the
 * list the one before it left. */
export function usePlaylist(planet: Planet, id: string) {
  const asked = useAsked(planet, id, () =>
    fetchPlaylist(planet.server, id, readToken(planet.state)),
  );
  const latest = useRef<Playlist>(undefined);
  if (asked.answer?.isOk === true) latest.current = asked.answer.value;
  const line = useRef(Promise.resolve());
  const send = async (plan: PlanChange, whenDone: (now: Playlist) => void): Promise<void> => {
    const change = latest.current && plan(latest.current);
    if (change === undefined) return;
    const answer = await callSignedIn(planet, (token) =>
      changePlaylist(planet.server, { id, change }, token),
    );
    if (answer.isOk) {
      latest.current = answer.value;
      planet.hush();
      asked.change(answer.value);
      whenDone(answer.value);
      return;
    }
    planet.say(answer.problem);
    if (answer.problem === SIGN_IN) planet.state.askToSignIn(null);
  };
  const change = (plan: PlanChange, whenDone: (now: Playlist) => void) => {
    line.current = line.current.then(() => send(plan, whenDone));
  };
  return { answer: asked.answer, tryAgain: asked.tryAgain, change };
}

export type ChangeList = ReturnType<typeof usePlaylist>['change'];
