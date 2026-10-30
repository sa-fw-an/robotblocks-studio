import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isPlainObject } from '@rbs/plugin-api';
import type { Booking, PlainValue, SentMessage } from '@rbs/plugin-api';
import { test } from 'vitest';
import { writeSvg } from '../../../plugins/export-svg/write-svg';
import type { HitBooking, NoteBooking, SoundService } from '../../../plugins/sound/services';
import type { StagePictureService } from '../../../plugins/stage/services';
import { EXAMPLE_SECONDS, OURS_FOLDER, slugOf } from '../../../scripts/v3-compare/example-record';
import type { HeardNote, OurRecord, TurtleEnd } from '../../../scripts/v3-compare/example-record';
import { catalog } from '../src/catalog';
import { readExampleFile, readExampleList } from './example-base';
import { makeTestPlugin, startTestBase } from './test-base';

// Runs every example headlessly, as an export does, and writes what it played, printed and drew.
// Part of the v3 comparison, a dev tool: npx vitest run -c scripts/v3-compare/vitest.config.ts

const EVERY_PLUGIN = catalog.map((entry) => entry.info.name);
const ONLY = (process.env.V3_COMPARE_ONLY ?? '').split(',');
const PLACEHOLDER_PREFIX = 'v3.';
const RUN_TIMEOUT_MS = 120_000;
const MOST_SVG_LETTERS = 1_000_000;
// v3's canvas has no background of its own, so both pictures are painted on white.
const WHITE = { hue: 0, shade: 100, grey: 0 };

// Like the real sound plugin in a headless render: each note and hit is recorded as a booking.
const bookingSound = makeTestPlugin('sound', [], {
  start(api) {
    const book = (name: string, runTime: number, data: PlainValue) => {
      api.engine.record(name, runTime, data);
    };
    const sound: SoundService = {
      registerInstrument: () => undefined,
      listInstruments: () => [],
      listTunedInstruments: () => [],
      load: () => Promise.resolve({ failed: [] }),
      play: (note) => {
        book('sound.note', note.at, note);
      },
      hit: (hit) => {
        book('sound.hit', hit.at, hit);
      },
      setMasterVolume: () => undefined,
      playNow: () => undefined,
      hitNow: () => undefined,
      silence: () => undefined,
      stopInstrument: () => undefined,
    };
    api.services.provide('sound', sound);
  },
});

// `sound.piano` and `drums.kick` become `piano` and `kick`; the channel starts with the thread's id.
function toHeard(booking: Booking): HeardNote[] {
  if (booking.name !== 'sound.note' && booking.name !== 'sound.hit') return [];
  // A checked boundary: our own sound bookings, made just above.
  const sound = booking.data as NoteBooking | HitBooking;
  return [
    {
      at: sound.at,
      hz: 'hz' in sound ? sound.hz : null,
      length: sound.length,
      instrument: sound.instrument.slice(sound.instrument.indexOf('.') + 1),
      voice: sound.channel.split('/')[0] ?? '',
    },
  ];
}

function turtleEnds(bookings: Booking[]): TurtleEnd[] {
  const ends = new Map<string, TurtleEnd>();
  for (const { name, data } of bookings) {
    if (!isPlainObject(data) || typeof data.id !== 'string') continue;
    if (name === 'stage.spriteHidden') ends.delete(data.id);
    if (name !== 'stage.sprite' || !isPlainObject(data.sprite)) continue;
    const { at, heading } = data.sprite;
    if (!isPlainObject(at) || typeof heading !== 'number') continue;
    ends.set(data.id, { name: data.id, x: Number(at.x), y: Number(at.y), heading });
  }
  return [...ends.values()];
}

// One field of a message's data, as text.
function fieldOf(message: SentMessage, field: string): string {
  const value = isPlainObject(message.data) ? message.data[field] : undefined;
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

async function recordExample(file: string): Promise<OurRecord> {
  const base = await startTestBase(EVERY_PLUGIN, [bookingSound]);
  base.program.open(readExampleFile(file));
  const project = base.program.read();
  const render = await base.kernel.apiFor('logic').engine.renderHeadless(project, {
    seed: 1,
    maxTime: EXAMPLE_SECONDS,
  });
  const failures = render.messages.filter((message) => message.name === 'run.blockFailed');
  const stage = base.kernel.apiFor('export-svg').services.get<StagePictureService>('stage.picture');
  const svgAfter = (seconds: number) => {
    const bookings = render.bookings.filter((booking) => booking.runTime <= seconds);
    const picture = { ...stage.pictureAfter(bookings), background: WHITE };
    return writeSvg(picture, (color) => stage.colorToCss(color));
  };
  const svg = svgAfter(Infinity);
  const seconds = Array.from({ length: EXAMPLE_SECONDS }, (_unused, index) => index + 1);
  return {
    notes: render.bookings.flatMap(toHeard),
    printed: render.messages
      .filter((each) => each.name === 'logic.printed')
      .map((each) => fieldOf(each, 'text')),
    errors: failures.map((message) => {
      const blockName = project.blocks[fieldOf(message, 'block')]?.name ?? '?';
      return `${blockName}: ${fieldOf(message, 'code')}`;
    }),
    turtles: turtleEnds(render.bookings),
    isFinished: render.endReason === 'finished' || render.endReason === 'error',
    endTime: render.endTime,
    svg,
    // A drawing of many thousand lines is kept once only, or the record grows past what a file can hold.
    earlierSvgs: svg.length > MOST_SVG_LETTERS ? [] : seconds.map(svgAfter),
    placeholders: Object.values(project.blocks)
      .map((block) => block.name)
      .filter((name) => name.startsWith(PLACEHOLDER_PREFIX)),
  };
}

const examples = readExampleList().filter((each) => ONLY.some((part) => each.file.includes(part)));

test.each(examples)('records $title', { timeout: RUN_TIMEOUT_MS }, async ({ file }) => {
  mkdirSync(OURS_FOLDER, { recursive: true });
  const record = await recordExample(file);
  writeFileSync(join(OURS_FOLDER, `${slugOf(file)}.json`), JSON.stringify(record));
});
