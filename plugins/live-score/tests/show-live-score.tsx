import { act, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn, startPlugins } from '@rbs/kernel';
import type { BaseParts, CatalogEntry } from '@rbs/kernel';
import { defineBlock, PLUGIN_API_VERSION, isPlainObject, makeFraction } from '@rbs/plugin-api';
import type {
  PlainObject,
  PlainValue,
  PluginContents,
  SentMessage,
  ToolWindow,
} from '@rbs/plugin-api';
import { vi } from 'vitest';
import type { StartingMusic } from '../../music/services';
import type { ScoreMeter } from '../../score/services';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { LiveScoreView } from '../tools/live-score-view';
import { fakeProgram } from './fake-program';
import { meterNumbers, pickupOf, placeDrum, writeHeard } from './fake-score';

function findEnglish(fullKey: string): string {
  let found: PlainValue = { 'live-score': english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

function standIn(name: string, contents: PluginContents = {}): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(contents) };
}

// The music a project starts with when it changes none: 90, 4/4, C major, A4 at 440 Hz.
const STARTING_MUSIC: StartingMusic = {
  tempo: 90,
  meter: { beatsPerBar: 4, beatValue: makeFraction(1, 4) },
  key: { tonic: 'C', mode: 'major' },
  a4: 440,
};

// The Start block, with the shape and the mouth of logic's own.
const START_BLOCK = defineBlock({
  name: 'start',
  palette: 'action',
  shape: 'start',
  trigger: 'play',
});

function musicStandIn(meter: ScoreMeter): CatalogEntry {
  return standIn('music', {
    start: (api) => {
      const startingMusic = () => ({ ...STARTING_MUSIC, meter });
      api.services.provide('music.settings', { startingMusic });
    },
  });
}

const TOOL_WINDOW: ToolWindow = makeToolWindowStandIn();

/** What the sound stand-in was asked to play, by its function's name. */
type PlayedSound = { called: string; booking: PlainObject };

// The sound service, with only the parts the score plays back with; it records what it is asked.
function makeSoundStandIn(played: PlayedSound[]) {
  const record = (called: string) => (booking: PlainObject) => {
    played.push({ called, booking });
  };
  return {
    playNow: record('playNow'),
    hitNow: record('hitNow'),
    play: record('play'),
    hit: record('hit'),
    load: () => Promise.resolve({ failed: [] }),
  };
}

// What the plugin needs, as stand-ins.
function standInNeeds(meter: ScoreMeter, played: PlayedSound[]): CatalogEntry[] {
  return [
    standIn('tools'),
    musicStandIn(meter),
    standIn('logic', { blocks: [START_BLOCK] }),
    standIn('score', {
      start: (api) => {
        api.services.provide('score', { placeDrum, writeHeard, pickupOf, meterNumbers });
      },
    }),
    standIn('sound', {
      start: (api) => {
        api.services.provide('sound', makeSoundStandIn(played));
      },
    }),
  ];
}

/** Starts the plugin with stand-ins for its needs, in a project set to this meter, shows its window, and gives a way to send it messages and see what it played. */
export async function showLiveScore(
  changeBase: (base: BaseParts) => void = () => undefined,
  meter = STARTING_MUSIC.meter,
) {
  vi.useFakeTimers();
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.engine = { ...base.engine, status: () => 'stopped' };
  base.program = fakeProgram({}).program;
  // The sound clock is 4 seconds ahead of run time, and at 10 seconds now.
  base.time = { ...base.time, now: () => 10, toClockTime: (runTime) => runTime + 4 };
  changeBase(base);
  const played: PlayedSound[] = [];
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, ...standInNeeds(meter, played)],
    chosen: [info.name, 'sound', 'logic'],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  render(<LiveScoreView api={kernel.apiFor('live-score')} toolWindow={TOOL_WINDOW} />);
  return {
    played,
    // Messages arrive after the sender's step, and the window draws on the next screen frame.
    async send(...messages: SentMessage[]) {
      for (const message of messages) kernel.messages.sendFromRun(message);
      await act(async () => {
        await Promise.resolve();
        vi.advanceTimersByTime(100);
      });
    },
  };
}

/** Presses Edit, so the score's drags, keys and clicks change the blocks; it opens in View. */
export function chooseEditMode(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
}
