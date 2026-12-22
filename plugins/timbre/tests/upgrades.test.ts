import { expect, test } from 'vitest';
import { readDesign } from '../read-designs';
import { upgrades } from '../upgrades';
import { timbreProject } from './start-timbre';

test('upgrading to version 2 keeps an FM timbre sounding as it did, with harmonicity 3', () => {
  const project = timbreProject('bell', [{ name: 'timbre.fm-synth', slots: { modulation: 15 } }]);

  for (const step of upgrades) step.run(project);

  const fmSynth = project.blocks.in1;
  if (fmSynth === undefined) throw new Error('the FM synth block is gone');
  expect(readDesign([fmSynth]).synth).toEqual({ kind: 'fm', modulationIndex: 15, harmonicity: 3 });
});
