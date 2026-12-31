import { act, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import { makeFraction } from '@rbs/plugin-api';
import type { NewBlock, PlainValue, ToolWindow } from '@rbs/plugin-api';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import {
  makeServicePlugin,
  messagesDelivered,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import type {
  FollowedVoice,
  PreviewStep,
  SoundSingingService,
  VoiceListener,
  VoiceMoment,
} from '../../sound/services';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { HumView } from '../tools/hum-view';

const KEY_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const C_MAJOR = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

/** What the tool did: the blocks it wrote, what its window kept, the previews it played, the keys it tried, and how often it let go of the microphone, and whether it holds unsaved work. */
type HumRecord = {
  written: NewBlock[][];
  // The blocks it asked the editor to show.
  shown: string[];
  kept: PlainValue[];
  previews: PreviewStep[][];
  tried: number[];
  runsStopped: number;
  letGo: number;
  hasUnsavedWork: boolean;
};

/** A stand-in microphone: `answer` ends the asking, and `listener` is the tool's, to sing into. */
type FakeVoice = { listener: VoiceListener | undefined; answer: (voice: FollowedVoice) => void };

function fakeSinging(voice: FakeVoice): SoundSingingService {
  return {
    follow: (listener) => {
      voice.listener = listener;
      return new Promise((resolve) => {
        voice.answer = resolve;
      });
    },
  };
}

function spell(semitones: number): { name: string; octave: number } {
  return { name: KEY_NAMES[semitones % 12] ?? 'C', octave: Math.floor(semitones / 12) };
}

const MUSIC_SERVICES = {
  'music.tempo': { projectTempo: () => 90, isTempo: (bpm: number) => bpm >= 30 && bpm <= 1000 },
  'music.settings': {
    startingMusic: () => ({ meter: { beatsPerBar: 3, beatValue: makeFraction(1, 4) } }),
  },
  'music.pitches': {
    semitonesOf: ({ name, octave }: { name: string; octave: number }) =>
      octave * 12 + KEY_NAMES.indexOf(name),
    hertzOfSemitones: (semitones: number) => 440 * 2 ** ((semitones - 57) / 12),
  },
  'music.key': {
    scaleNotes: () => C_MAJOR.map((name) => ({ name, octave: 4 })),
    spellInProjectKey: spell,
    pitchWordsInProjectKey: (semitones: number) => Object.values(spell(semitones)).join(' '),
    listenToKeyChanges: () => () => undefined,
    spellingNow: () => '',
  },
};

function fakeTools(record: HumRecord) {
  return {
    // The blocks written last are still there, so the next Make blocks writes over them.
    stillMade: () => (record.written.length === 0 ? [] : ['new1']),
    writeAgainStep: (_project: unknown, { blocks }: { blocks: NewBlock[] }) => {
      record.written.push(blocks);
      return { step: { label: '', source: 'tool', changes: [], focus: [] }, made: ['new1'] };
    },
  };
}

function fakeSound(record: HumRecord) {
  return {
    playPreview: (steps: PreviewStep[], showStep: (step: number | undefined) => void) => {
      record.previews.push(steps);
      showStep(0);
      return () => {
        showStep(undefined);
      };
    },
    playNow: ({ hz }: { hz: number }) => record.tried.push(Math.round(hz)),
  };
}

function startTool(record: HumRecord, voice: FakeVoice) {
  const base = makeBaseStandIns();
  base.findText = makeFindWords({ [info.name]: english });
  base.tools.showBlock = (id) => record.shown.push(id);
  base.program = { ...base.program, read: () => EMPTY_PROJECT };
  base.tools = {
    ...base.tools,
    stop: () => {
      record.runsStopped += 1;
    },
  };
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('tools', { tools: fakeTools(record) }),
      makeServicePlugin('music', MUSIC_SERVICES),
      makeServicePlugin('sound', { sound: fakeSound(record), 'sound.singing': fakeSinging(voice) }),
    ],
    [info.name],
    base,
  );
}

function fakeWindow(record: HumRecord, saved: PlainValue | undefined): ToolWindow {
  return {
    ...makeToolWindowStandIn(),
    savedWork: saved,
    saveWork: (value) => record.kept.push(value),
    setUnsavedWork: (hasUnsavedWork) => {
      record.hasUnsavedWork = hasUnsavedWork;
    },
  };
}

/** Shows the tool with only its needs as stand-ins, in a project at tempo 90 in C major, with what its window kept before. */
export async function showHum(saved?: PlainValue) {
  const record: HumRecord = {
    ...{ written: [], shown: [], kept: [], previews: [], tried: [] },
    ...{ runsStopped: 0, letGo: 0, hasUnsavedWork: false },
  };
  const voice: FakeVoice = { listener: undefined, answer: () => undefined };
  const kernel = await startTool(record, voice);
  const toolWindow = fakeWindow(record, saved);
  const { unmount } = render(<HumView api={kernel.apiFor(info.name)} toolWindow={toolWindow} />);
  const answer = (given: FollowedVoice) =>
    act(async () => {
      voice.answer(given);
      await Promise.resolve();
    });
  return {
    record,
    unmount,
    refuse: (problem: 'refused' | 'missing' | 'busy') => answer({ problem }),
    allow: () =>
      answer({
        stop: () => {
          record.letGo += 1;
        },
      }),
    hear: (moments: readonly VoiceMoment[]) => {
      act(() => voice.listener?.hear(moments));
    },
    unplug: () => {
      act(() => voice.listener?.ended());
    },
    send: (message: string) =>
      act(async () => {
        kernel.messages.send(message, {});
        await messagesDelivered();
      }),
  };
}

/** The tool on screen, as `showHum` gives it. */
export type ShownHum = Awaited<ReturnType<typeof showHum>>;

/** Clicks a button by its words. */
export function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

/** Records these moments from Record to Stop. */
export async function record(hum: ShownHum, moments: readonly VoiceMoment[]): Promise<void> {
  press('Record');
  await hum.allow();
  hum.hear(moments);
  press('Stop');
}

/** The names of the notes shown, from left to right. */
export function shownNotes(): (string | null)[] {
  const roll = screen.queryByRole('group', { name: 'Notes of your tune' });
  return [...(roll?.querySelectorAll('button') ?? [])].map((note) => note.textContent);
}
