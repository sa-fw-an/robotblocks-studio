import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolAction, ToolProps } from '@rbs/plugin-api';
import { addExampleSong } from '../example-song';
import type { SongAhead } from '../notes-ahead';
import { countSongVerses, findVoices, voicesToShow } from '../song-voices';
import type { Voice } from '../song-voices';
import type { VerseChoice } from '../verse-turns';
import { FullWords } from './full-view';
import { NoWords } from './no-words';
import './sing-along.css';
import { EVERY_VOICE, SongChoices } from './song-choices';
import type { SongWordsProps } from './song-words-view';
import { useCountIn } from './use-count-in';
import type { CountIn } from './use-count-in';
import { useSongAhead } from './use-song-ahead';
import { useRunTime, useSungRun } from './use-sung-run';
import { WordsScreen } from './words-screen';

function stopAction(api: PluginApi, act: () => void): ToolAction {
  return { name: 'stop', label: api.text.find('stop'), icon: 'stop', act };
}

function mainAction(api: PluginApi, countIn: CountIn, isEmpty: boolean): ToolAction {
  const find = (key: string) => api.text.find(key);
  const status = api.engine.status();
  if (status === 'paused') {
    const act = () => {
      api.tools.resume();
    };
    return { name: 'resume', label: find('resume'), icon: 'play', act };
  }
  if (status === 'running')
    return stopAction(api, () => {
      api.tools.stop();
    });
  if (countIn.count !== undefined) return stopAction(api, countIn.cancel);
  if (isEmpty) {
    const act = () => {
      addExampleSong(api);
    };
    return { name: 'example', label: find('addExample'), icon: 'plus', act };
  }
  return { name: 'start', label: find('start'), icon: 'play', act: countIn.start };
}

// While paused the main button is Resume, so Stop stands beside it.
function pausedActions(api: PluginApi): ToolAction[] {
  if (api.engine.status() !== 'paused') return [];
  const stop = () => {
    api.tools.stop();
  };
  return [stopAction(api, stop)];
}

function otherActions(api: PluginApi, isEmpty: boolean, goFull: () => void): ToolAction[] {
  const full: ToolAction = {
    name: 'full',
    label: api.text.find('full'),
    icon: 'fullScreen',
    act: goFull,
  };
  const paused = pausedActions(api);
  return isEmpty && paused.length === 0 ? [] : [...paused, full];
}

type StatusParts = {
  api: PluginApi;
  song: SongAhead | undefined;
  voices: readonly Voice[];
  shown: readonly Voice[];
  hasNoPlay: boolean;
};

// Only what changes a few times in a song, as screen readers say each change.
function statusKey({ api, song, voices, shown, hasNoPlay }: StatusParts): string {
  if (hasNoPlay) return 'status.noPlay';
  if (song === undefined) return 'status.reading';
  if (api.engine.status() === 'paused') return 'status.paused';
  if (voices.length === 0) return song.hasWords ? '' : 'status.empty';
  if (shown.some((voice) => voice.isSurprise)) return 'status.surprise';
  if (shown.length < voices.length) return 'status.someVoices';
  if (song.isCut) return 'status.cut';
  return api.engine.status() === 'running' ? 'status.singing' : 'status.ready';
}

function statusWords(parts: StatusParts): string {
  const key = statusKey(parts);
  return key === '' ? '' : parts.api.text.find(key);
}

// Whose words show and in which verse, and what is known of the song now.
function useSong(api: PluginApi) {
  const run = useSungRun(api);
  const now = useRunTime(api);
  const song = useSongAhead(api);
  const [stack, setStack] = useState(EVERY_VOICE);
  const [verse, setVerse] = useState<VerseChoice>('turns');
  const ahead = song?.threads ?? [];
  const voices = findVoices(run, ahead, now, verse);
  // The stack chosen may be gone since, or not play this time.
  const chosen = voices.some((voice) => voice.stack === stack) ? stack : EVERY_VOICE;
  const shown = voicesToShow(voices, chosen, now);
  const verseCount = countSongVerses(run, ahead);
  const choices = { voices, stack: chosen, setStack, verse, setVerse, verseCount };
  return { song, now, voices, shown, choices };
}

/** The Sing-along tool: the song's words, large, with the syllable being sung lit. */
export function SingAlongView({ api }: ToolProps): ReactNode {
  const { song, now, voices, shown, choices } = useSong(api);
  const [isFull, setIsFull] = useState(false);
  const countIn = useCountIn(api);
  const goFull = () => {
    setIsFull(true);
  };
  const leaveFull = useCallback(() => {
    setIsFull(false);
  }, []);
  const isRunning = api.engine.status() !== 'stopped';
  const isEmpty = voices.length === 0 && song?.hasWords === false;
  const main = mainAction(api, countIn, isEmpty);
  const { count, hasNoPlay } = countIn;
  const status = statusWords({ api, song, voices, shown, hasNoPlay });
  const words: SongWordsProps = { api, voices: shown, now, isRunning, count };
  return (
    <div className="sing-along rbs-tool-recipe">
      <div className="sing-along-bar">
        <ToolActions main={main} others={otherActions(api, isEmpty, goFull)} />
        <SongChoices api={api} {...choices} />
      </div>
      <div className="rbs-tool-recipe-body sing-along-body">
        {isEmpty ? <NoWords api={api} /> : <WordsScreen {...words} />}
      </div>
      <ToolStatusLine words={status} isProblem={hasNoPlay} />
      {isFull && (
        <FullWords {...{ words, main, status }} others={pausedActions(api)} leave={leaveFull} />
      )}
    </div>
  );
}
