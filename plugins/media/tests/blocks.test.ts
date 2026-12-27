import { afterEach, expect, test, vi } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import clearMediaBlock from '../blocks/clear-media';
import costumeBlock from '../blocks/costume';
import imageBlock from '../blocks/image';
import playSoundFileBlock from '../blocks/play-sound-file';
import showBlock from '../blocks/show';
import speakBlock from '../blocks/speak';
import stopSoundFileBlock from '../blocks/stop-sound-file';
import { PICTURE, SOUND, runBlock, startMedia } from './start-media';
import type { StageSprite } from '../../stage/services';

const TURTLE_PEN = { color: { hue: 30, shade: 50, grey: 100 }, translucency: 0, size: 3 };

const TURTLE: StageSprite = {
  image: 'turtle.svg',
  at: { x: 30, y: 40 },
  heading: 90,
  size: 40,
  layer: 'actor',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

async function preparedMedia(options: Parameters<typeof startMedia>[0] = {}) {
  const world = await startMedia({ assets: [PICTURE, SOUND], turtle: TURTLE, ...options });
  await world.prepare();
  return world;
}

function pictureOf(world: Awaited<ReturnType<typeof preparedMedia>>) {
  return runBlock(imageBlock, world.ctx, { file: { asset: PICTURE.id } });
}

test('image gives the picture of a file added to the project', async () => {
  const world = await preparedMedia();

  expect(pictureOf(world)).toEqual({ picture: expect.stringMatching(/^blob:/) as string });
});

test('image with no file chosen gives no picture', async () => {
  const world = await preparedMedia();

  expect(runBlock(imageBlock, world.ctx, { file: { asset: '' } })).toEqual({ picture: '' });
});

test('image whose bytes this browser lacks stops with "missing file"', async () => {
  const world = await preparedMedia({ hasBytes: false });

  expect(() => pictureOf(world)).toThrow(new FakeFailure('missingFile'));
});

test('a headless render gives the picture too, so exports show it', async () => {
  const world = await startMedia({ assets: [PICTURE], turtle: TURTLE });
  await world.prepare(true);
  world.render.isOn = true;

  expect(pictureOf(world)).toEqual({ picture: expect.stringMatching(/^blob:/) as string });
});

test('a live run still gives pictures while a render gets ready, and after it', async () => {
  const world = await preparedMedia();

  await world.prepare(true);

  expect(pictureOf(world)).toEqual({ picture: expect.stringMatching(/^blob:/) as string });
});

test('avatar dresses this thread’s turtle in the picture, size steps wide', async () => {
  const world = await preparedMedia();
  const picture = pictureOf(world);

  runBlock(costumeBlock, world.ctx, { size: 55, picture: picture as never });

  expect(world.happened.costumes).toEqual([
    {
      at: 1.5,
      id: 'turtle.s1',
      costume: { image: expect.stringMatching(/^blob:/) as string, size: 55 },
    },
  ]);
});

test('avatar dresses the home stack’s turtle when the thread runs another stack, like a click’s', async () => {
  const world = await preparedMedia();
  const picture = pictureOf(world);
  const ctx = { ...world.ctx, thread: { ...world.ctx.thread, stack: 'e1', home: 's1' } };

  runBlock(costumeBlock, ctx, { size: 55, picture: picture as never });

  expect(world.happened.costumes.map((costume) => costume.id)).toEqual(['turtle.s1']);
});

test('avatar inside as-thread dresses the turtle this thread drives', async () => {
  const world = await preparedMedia();
  const picture = pictureOf(world);
  const drivingS2 = { drivenStack: () => 's2', spriteId: (stack: string) => `turtle.${stack}` };
  const service = (name: string) => (name === 'turtle' ? drivingS2 : world.ctx.service(name));
  const ctx = { ...world.ctx, service } as typeof world.ctx;

  runBlock(costumeBlock, ctx, { size: 55, picture: picture as never });

  expect(world.happened.costumes.map((costume) => costume.id)).toEqual(['turtle.s2']);
});

test('avatar only dresses the turtle: the turtle plugin puts it on the stage, not avatar', async () => {
  const world = await preparedMedia();

  runBlock(costumeBlock, world.ctx, { size: 300, picture: pictureOf(world) as never });

  expect(world.happened.sprites).toEqual([]);
  expect(world.happened.costumes).toHaveLength(1);
});

test('avatar with no picture keeps the turtle’s own look', async () => {
  const world = await preparedMedia();

  runBlock(costumeBlock, world.ctx, { size: 55, picture: { picture: '' } });
  runBlock(costumeBlock, world.ctx, { size: 55, picture: '' });

  expect(world.happened.costumes).toEqual([]);
});

test('avatar with something that is not a picture stops with a kind error', async () => {
  const world = await preparedMedia();

  expect(() => runBlock(costumeBlock, world.ctx, { size: 55, picture: 12 })).toThrow(
    new FakeFailure('notAPicture'),
  );
});

test('show puts a picture at the turtle, facing its way, as its own sprite in the scene', async () => {
  const world = await preparedMedia();

  runBlock(showBlock, world.ctx, { size: 80, what: pictureOf(world) as never });

  expect(world.happened.sprites).toEqual([
    {
      at: 1.5,
      id: 'media.s1.1',
      sprite: {
        image: expect.stringMatching(/^blob:/) as string,
        size: 80,
        at: TURTLE.at,
        heading: 90,
        layer: 'scene',
      },
    },
  ]);
});

test('show draws text and numbers at the turtle, size steps tall', async () => {
  const world = await preparedMedia();

  runBlock(showBlock, world.ctx, { size: 24, what: 'hello' });
  runBlock(showBlock, world.ctx, { size: 24, what: 12 });

  expect(world.happened.drawings.map(({ drawing }) => drawing)).toMatchObject([
    { kind: 'text', text: 'hello', size: 24, at: TURTLE.at, heading: 90 },
    { kind: 'text', text: '12' },
  ]);
});

test('shown text is owned by the stack of the turtle the thread drives, so that turtle’s clear takes it', async () => {
  const turtleFacts = {
    drivenStack: () => 's9',
    read: () => ({ x: 0, y: 0, heading: 0, hue: 0 }),
    writing: () => ({ pen: TURTLE_PEN, font: 'serif' }),
    drawAfterMoves: () => false,
  };
  const world = await startMedia({ turtleFacts });
  await world.prepare();

  runBlock(showBlock, world.ctx, { size: 24, what: 'hi' });

  expect(world.happened.drawings[0]?.drawing).toMatchObject({ kind: 'text', owner: 's9' });
});

test('show reads where the turtle really is from the turtle plugin, even while its picture moves later', async () => {
  const turtleFacts = {
    drivenStack: () => 's1',
    read: () => ({ x: 50, y: 60, heading: 90, hue: 0 }),
    writing: () => ({ pen: TURTLE_PEN, font: 'serif' }),
    drawAfterMoves: () => false,
  };
  const world = await startMedia({ turtleFacts });
  await world.prepare();

  runBlock(showBlock, world.ctx, { size: 24, what: 'hi' });

  expect(world.happened.drawings[0]?.drawing).toMatchObject({ at: { x: 50, y: 60 }, heading: 90 });
});

test('show writes text in the pen colour and font of the turtle, one line under another', async () => {
  const world = await preparedMedia();
  const pen = { color: { hue: 30, shade: 50, grey: 100 }, translucency: 0, size: 3 };
  const turtle = {
    writing: () => ({ pen, font: 'serif' }),
    drivenStack: () => 's1',
    read: () => ({ ...TURTLE.at, heading: TURTLE.heading, hue: 0 }),
    drawAfterMoves: () => false,
  };
  const service = (name: string) => (name === 'turtle' ? turtle : world.ctx.service(name));
  const ctx = { ...world.ctx, service } as typeof world.ctx;

  runBlock(showBlock, ctx, { size: 10, what: 'one\ntwo' });
  const turtleY = expect.closeTo(TURTLE.at.y) as number;

  expect(world.happened.drawings.map(({ drawing }) => drawing)).toMatchObject([
    { kind: 'text', text: 'one', font: 'serif', pen, at: TURTLE.at },
    { kind: 'text', text: 'two', font: 'serif', pen, at: { x: TURTLE.at.x - 10, y: turtleY } },
  ]);
});

test('show writes another plugin’s value as print shows it', async () => {
  const world = await preparedMedia();
  const logic = { printedText: () => 'C4' };
  const service = (name: string) => (name === 'logic' ? logic : world.ctx.service(name));
  const ctx = { ...world.ctx, service } as typeof world.ctx;

  runBlock(showBlock, ctx, { size: 24, what: { name: 'do', octave: 4 } });

  expect(world.happened.drawings.map(({ drawing }) => drawing)).toMatchObject([
    { kind: 'text', text: 'C4' },
  ]);
});

test('show inside a note hands its words to the turtle, to draw once the moves before them are drawn', async () => {
  const kept: unknown[] = [];
  const turtleFacts = {
    drivenStack: () => 's1',
    read: () => ({ x: 0, y: 100, heading: 0, hue: 0 }),
    writing: () => ({ pen: TURTLE_PEN, font: 'serif' }),
    drawAfterMoves: (_ctx: unknown, drawing: unknown) => kept.push(drawing) > 0,
  };
  const world = await startMedia({ turtleFacts });
  await world.prepare();

  runBlock(showBlock, world.ctx, { size: 24, what: 'hi' });

  expect(world.happened.drawings).toEqual([]);
  expect(kept).toMatchObject([{ kind: 'text', text: 'hi', at: { x: 0, y: 100 } }]);
});

test('a turtle that hasn’t moved shows things at home', async () => {
  const world = await startMedia({ turtle: undefined });
  await world.prepare();

  runBlock(showBlock, world.ctx, { size: 24, what: 'hi' });

  expect(world.happened.drawings[0]?.drawing).toMatchObject({ at: { x: 0, y: 0 }, heading: 0 });
});

const SNAPSHOT = { picture: 'data:image/jpeg;base64,AAAA' };
const NEXT_SNAPSHOT = { picture: 'data:image/jpeg;base64,BBBB' };

function shownIds(world: Awaited<ReturnType<typeof preparedMedia>>): string[] {
  return world.happened.sprites.map((shown) => shown.id);
}

test('show with the camera’s video in a loop is one picture that changes', async () => {
  const world = await preparedMedia();

  runBlock(showBlock, world.ctx, { size: 80, what: SNAPSHOT });
  runBlock(showBlock, world.ctx, { size: 80, what: NEXT_SNAPSHOT });

  expect(shownIds(world)).toEqual(['media.s1.1', 'media.s1.1']);
  expect(world.happened.sprites[1]?.sprite).toMatchObject({ image: NEXT_SNAPSHOT.picture });
});

test('show with a camera picture of another size leaves the one before on the stage', async () => {
  const world = await preparedMedia();

  runBlock(showBlock, world.ctx, { size: 80, what: SNAPSHOT });
  runBlock(showBlock, world.ctx, { size: 40, what: NEXT_SNAPSHOT });

  expect(shownIds(world)).toEqual(['media.s1.1', 'media.s1.2']);
});

test('show after erase media uses the same sprite again, so a picture loop doesn’t blink', async () => {
  const world = await preparedMedia();
  runBlock(showBlock, world.ctx, { size: 80, what: SNAPSHOT });
  runBlock(clearMediaBlock, world.ctx);

  runBlock(showBlock, world.ctx, { size: 80, what: NEXT_SNAPSHOT });

  expect(shownIds(world)).toEqual(['media.s1.1', 'media.s1.1', 'media.s1.1']);
});

test('erase media takes away the pictures this turtle showed', async () => {
  const world = await preparedMedia();
  runBlock(showBlock, world.ctx, { size: 80, what: pictureOf(world) as never });
  runBlock(showBlock, world.ctx, { size: 80, what: pictureOf(world) as never });

  runBlock(clearMediaBlock, world.ctx);

  const hidden = world.happened.sprites.filter((shown) => shown.sprite === 'hidden');
  expect(hidden.map((shown) => shown.id)).toEqual(['media.s1.1', 'media.s1.2']);
});

test('erase media in its main stack takes away pictures its turtle showed from a click’s stack', async () => {
  const world = await preparedMedia();
  const clickCtx = { ...world.ctx, thread: { ...world.ctx.thread, stack: 'e1', home: 's1' } };
  runBlock(showBlock, clickCtx, { size: 80, what: pictureOf(world) as never });

  runBlock(clearMediaBlock, world.ctx);

  const hidden = world.happened.sprites.filter((shown) => shown.sprite === 'hidden');
  expect(hidden.map((shown) => shown.id)).toEqual(['media.s1.1']);
});

test('speak reads the text aloud with the browser’s voice when due, and Stop silences it', async () => {
  const speech = { speak: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal('speechSynthesis', speech);
  vi.stubGlobal('document', { documentElement: { lang: 'en' } });
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(readonly text: string) {}
    },
  );
  const world = await preparedMedia();

  runBlock(speakBlock, world.ctx, { text: 'hello' });
  expect(speech.speak).not.toHaveBeenCalled();
  for (const show of world.happened.visuals) show();

  expect(speech.speak).toHaveBeenCalledWith({ text: 'hello', lang: 'en' });
  world.pressStop();
  expect(speech.cancel).toHaveBeenCalled();
});

test('speak uses the voice of the app’s language', async () => {
  const speech = { speak: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal('speechSynthesis', speech);
  vi.stubGlobal('document', { documentElement: { lang: 'es' } });
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      lang = '';
      constructor(readonly text: string) {}
    },
  );
  const world = await preparedMedia();

  runBlock(speakBlock, world.ctx, { text: 'hola' });
  for (const show of world.happened.visuals) show();

  expect(speech.speak).toHaveBeenCalledWith({ text: 'hola', lang: 'es' });
});

test('speak keeps quiet in a stack that music mutes, and speaks when music lets it sound', async () => {
  const silent = await startMedia({ music: { isSilent: true } });
  runBlock(speakBlock, silent.ctx, { text: 'hello' });
  expect(silent.happened.visuals).toEqual([]);

  const heard = await startMedia({ music: {} });
  runBlock(speakBlock, heard.ctx, { text: 'hello' });
  expect(heard.happened.visuals).toHaveLength(1);
});

test('a headless render speaks nothing', async () => {
  const world = await startMedia();
  await world.prepare(true);
  world.render.isOn = true;

  runBlock(speakBlock, world.ctx, { text: 'hello' });

  expect(world.happened.visuals).toEqual([]);
});

test('play sound file books the file on the sound clock at the thread’s run time', async () => {
  const world = await preparedMedia();

  runBlock(playSoundFileBlock, world.ctx, { file: { asset: SOUND.id } });

  expect(world.happened.instruments).toEqual(['media.file-a2']);
  expect(world.happened.hits).toMatchObject([
    { instrument: 'media.file-a2', at: 1.5, channel: '7/media.file-a2' },
  ]);
});

test('an export straight after opening loads the sound file, so play sound file books it', async () => {
  const world = await startMedia({ assets: [SOUND] });
  await world.prepare(true);

  runBlock(playSoundFileBlock, world.ctx, { file: { asset: SOUND.id } });

  expect(world.happened.instruments).toEqual(['media.file-a2']);
  expect(world.happened.hits).toMatchObject([{ instrument: 'media.file-a2' }]);
});

test('play sound file with no file plays nothing; with missing bytes it stops', async () => {
  const world = await preparedMedia();
  runBlock(playSoundFileBlock, world.ctx, { file: { asset: '' } });
  expect(world.happened.hits).toEqual([]);

  const lacking = await preparedMedia({ hasBytes: false });
  expect(() => runBlock(playSoundFileBlock, lacking.ctx, { file: { asset: SOUND.id } })).toThrow(
    new FakeFailure('missingFile'),
  );
});

test('play sound file with the Sound plugin off stops with a kind error', async () => {
  const world = await preparedMedia({ isSoundOn: false });

  expect(() => runBlock(playSoundFileBlock, world.ctx, { file: { asset: SOUND.id } })).toThrow(
    new FakeFailure('needsPlugin', { plugin: 'sound' }),
  );
});

test('stop sound files stops every loaded sound file at the thread’s run time', async () => {
  const world = await preparedMedia();

  runBlock(stopSoundFileBlock, world.ctx);

  expect(world.happened.stops).toEqual([{ instrument: 'media.file-a2', at: 1.5 }]);
});

test('stop sound files with the Sound plugin off does nothing, as nothing can be playing', async () => {
  const world = await preparedMedia({ isSoundOn: false });

  expect(runBlock(stopSoundFileBlock, world.ctx)).toBeUndefined();
});

test('speak is quiet on the way to a later block', async () => {
  const world = await preparedMedia();
  vi.spyOn(world.api.time, 'isSkipped').mockReturnValue(true);

  runBlock(speakBlock, world.ctx, { text: 'hello' });

  expect(world.happened.visuals).toEqual([]);
});
