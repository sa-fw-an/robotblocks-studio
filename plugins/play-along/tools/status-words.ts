import type { PluginApi } from '@rbs/plugin-api';
import type { Player } from '../player';
import type { Song } from '../song';
import { resultWords } from './summary-card';
import type { MidiState } from './use-midi-piano';
import type { Notice } from './use-player';
import { LONGEST_SECONDS } from './use-song';

/** What the status line knows of. */
export type StatusFacts = {
  player: Player;
  song: Song | undefined;
  // The project changed since the song was read.
  isOutdated: boolean;
  notice: Notice | undefined;
  midi: MidiState;
  nameOf: (key: number) => string;
};

type Status = { words: string; isProblem?: boolean };

function playingWords(api: PluginApi, { player, nameOf, isOutdated }: StatusFacts): string {
  if (player.awaited.length > 0) {
    const keys = [...new Set(player.awaited.map(({ key }) => nameOf(key)))];
    const names = keys.join(api.text.find('listSeparator'));
    return api.text.find('status.waiting').replace('{keys}', names);
  }
  return api.text.find(isOutdated ? 'status.changed' : 'status.playing');
}

function readyWords(api: PluginApi, { song, isOutdated, midi }: StatusFacts): string {
  if (song === undefined || isOutdated) return api.text.find('status.reading');
  if (song.hasFailed) return api.text.find('status.blockFailed');
  if (song.parts.length === 0) return api.text.find('status.empty');
  if (midi === 'none' || midi === 'refused') return api.text.find(`status.midi.${midi}`);
  const minutes = String(LONGEST_SECONDS / 60);
  if (song.isCut) return api.text.find('status.cut').replace('{minutes}', minutes);
  return api.text.find('status.ready');
}

/** The status line's words: a problem first, then what just happened, then what the player is doing. */
export function statusOf(api: PluginApi, facts: StatusFacts): Status {
  const { player, notice } = facts;
  if (player.hasNoSound) return { words: api.text.find('status.noSound'), isProblem: true };
  if (player.status === 'starting') return { words: api.text.find('status.starting') };
  if (player.status === 'playing') return { words: playingWords(api, facts) };
  if (notice !== undefined) return { words: api.text.find(`status.${notice}`) };
  if (player.status === 'paused') return { words: api.text.find('status.paused') };
  if (player.summary !== undefined) return { words: resultWords(api, player.summary) };
  return { words: readyWords(api, facts) };
}
