import { afterEach, expect, test, vi } from 'vitest';
import playSoundFileBlock from '../blocks/play-sound-file';
import speakBlock from '../blocks/speak';
import { SOUND, runBlock, startMedia } from './start-media';

afterEach(() => {
  vi.unstubAllGlobals();
});

async function mediaWithMixer(music: { mixVolume?: number }) {
  const world = await startMedia({ assets: [SOUND], music });
  await world.prepare();
  return world;
}

test('speak is as quiet as the Mixer makes its stack', async () => {
  const speech = { speak: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal('speechSynthesis', speech);
  vi.stubGlobal('document', { documentElement: { lang: 'en' } });
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(readonly text: string) {}
    },
  );
  const world = await mediaWithMixer({ mixVolume: 40 });

  runBlock(speakBlock, world.ctx, { text: 'hello' });
  for (const show of world.happened.visuals) show();

  expect(speech.speak).toHaveBeenCalledWith({ text: 'hello', lang: 'en', volume: 0.4 });
});

test('a sound file is booked with the volume the Mixer gives its stack, and with none at full', async () => {
  const quiet = await mediaWithMixer({ mixVolume: 40 });
  runBlock(playSoundFileBlock, quiet.ctx, { file: { asset: SOUND.id } });
  expect(quiet.happened.hits).toEqual([expect.objectContaining({ mixVolume: 40 })]);

  const full = await mediaWithMixer({});
  runBlock(playSoundFileBlock, full.ctx, { file: { asset: SOUND.id } });
  expect(full.happened.hits[0]).not.toHaveProperty('mixVolume');
});
