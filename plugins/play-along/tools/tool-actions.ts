import type { PluginApi, ToolAction } from '@rbs/plugin-api';
import { finish, pause } from '../player';
import type { PlayAlong } from './use-play-along';

const PLAY_WORDS = { ready: 'play', paused: 'goOn', done: 'playAgain' };

function mainAction(find: (key: string) => string, tool: PlayAlong): ToolAction {
  const { player, start, part, isOutdated } = tool;
  const { status } = player;
  if (status === 'playing' || status === 'starting') {
    const act = () => {
      pause(player);
    };
    return { name: 'pause', label: find('pause'), icon: 'pause', act };
  }
  // A paused song goes on as it was read; any other start waits for the newest project.
  const isDisabled = part === undefined || (isOutdated && status !== 'paused');
  return { name: 'play', label: find(PLAY_WORDS[status]), icon: 'play', act: start, isDisabled };
}

/** The tool's buttons: Play or Pause, Stop, and Start again. */
export function actionsOf(api: PluginApi, tool: PlayAlong) {
  const find = (key: string) => api.text.find(key);
  const { player, root, startSong } = tool;
  const isDisabled = player.status === 'ready' || player.status === 'done';
  const stop = () => {
    root.current?.focus();
    finish(player);
  };
  const again = () => {
    startSong(player.practice.song);
  };
  const others: ToolAction[] = [
    { name: 'stop', label: find('stop'), icon: 'stop', act: stop, isDisabled },
    { name: 'again', label: find('startAgain'), icon: 'loop', act: again, isDisabled },
  ];
  return { main: mainAction(find, tool), others };
}
