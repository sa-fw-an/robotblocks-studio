import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { MusicSettingsService } from '../music/services';
import type { ScoreService } from '../score/services';
import { barLengthOf, startBars } from './bars';
import { HEARD_MESSAGES, hearChange, hearMessage, makeScore } from './live-score';
import type { LiveScore } from './live-score';

/** The score since the last Play, and a count that goes up with each change, so the window knows when to draw again. */
export type ScoreKeeper = { score: LiveScore; changes: number };

const CHANGE_MESSAGES = ['music.keyChanged', 'music.meterChanged', 'music.tempoChanged'];

const keepers = new WeakMap<PluginApi, ScoreKeeper>();

// No message says the meter the project starts in, or a stack's pickup, so both are read as its thread starts.
function readThreadStart(api: PluginApi, score: LiveScore, startedAt: number): void {
  const thread = score.threads.findLast((each) => each.id === score.startedCount);
  if (thread === undefined) return;
  thread.meter = api.services.get<MusicSettingsService>('music.settings').startingMusic().meter;
  thread.bars = startBars(undefined, barLengthOf(thread.meter));
  const scoreService = api.services.get<ScoreService>('score');
  const project = api.program.read();
  thread.countWaits = scoreService.countWaits(project, startedAt);
  if (thread.stack === '') return;
  const pickup = scoreService.pickupOf(project, thread.stack);
  if (pickup !== undefined) thread.pickup = pickup;
}

// The score is kept from the plugin's start, so a window opened mid-run still shows the run from its first note.
/** Starts keeping the score for this start of the plugin. Call it once, in `start`. */
export function startScoreKeeper(api: PluginApi): void {
  const keeper: ScoreKeeper = { score: makeScore(), changes: 0 };
  keepers.set(api, keeper);
  for (const name of HEARD_MESSAGES) {
    api.messages.on(name, (message) => {
      hearMessage(keeper.score, message);
      if (name === 'run.threadStarted') readThreadStart(api, keeper.score, message.runTime ?? 0);
      keeper.changes += 1;
    });
  }
  for (const name of CHANGE_MESSAGES) {
    api.messages.on(name, (message) => {
      const heard = api.services.get<ScoreService>('score').readChange(message);
      if (heard === undefined) return;
      hearChange(keeper.score, heard.thread, heard.change);
      keeper.changes += 1;
    });
  }
}

export function findScoreKeeper(api: PluginApi): ScoreKeeper {
  const keeper = keepers.get(api);
  if (keeper === undefined) throw new Error('The live-score plugin has not started');
  return keeper;
}

/** Notes that the score changed this block, so its notes draw again, dashed, until the next Play. */
export function markChanged(keeper: ScoreKeeper, block: BlockId): void {
  keeper.score.changedBlocks.add(block);
  keeper.changes += 1;
}
