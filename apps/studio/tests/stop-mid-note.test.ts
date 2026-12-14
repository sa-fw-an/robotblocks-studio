import { expect, test } from 'vitest';
import type { StagePictureService, StageSpritesService } from '../../../plugins/stage/services';
import { openProject, readTestFile, startTestBase } from './test-base';

const TICK_SECONDS = 0.025;
// Partway through the long note, while its line is still growing.
const TICKS_INTO_NOTE = 40;

test('Stop in the middle of a note shows the whole line, where the turtle stands, as an export of the stage now saves it', async () => {
  const base = await startTestBase(['logic', 'stage', 'turtle', 'music', 'sound']);
  openProject(base, readTestFile('projects/long-note-line.json'));
  await base.engine.play(1);
  for (let tick = 0; tick < TICKS_INTO_NOTE; tick++) base.clock.advance(TICK_SECONDS);

  base.engine.stop();

  const api = base.kernel.apiFor('turtle');
  const picture = api.services.get<StagePictureService>('stage.picture').pictureNow();
  const sprite = api.services.get<StageSpritesService>('stage.sprites').findSprite('turtle.s1');
  const lines = picture.drawings.filter((drawing) => drawing.kind === 'line');
  expect(lines).toHaveLength(1);
  expect(lines[0]?.kind === 'line' && lines[0].points.at(-1)?.y).toBeCloseTo(100);
  expect(sprite?.at.y).toBeCloseTo(100);
});
