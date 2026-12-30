import { expect, test } from 'vitest';
import type { BlockSpecs } from '../../ai/block-specs.ts';
import { blockSpecsOf } from '../../ai/block-specs.ts';
import { loadExamples, quoteExamples } from '../../ai/examples.ts';
import { TEST_PLUGINS } from './test-blocks.ts';

const examples = loadExamples();
const BLUES = '12 bar blues';

// Every block the examples use, each by its full name.
function everyBlock(): BlockSpecs {
  const [test] = TEST_PLUGINS;
  const [first] = test?.blocks ?? [];
  if (test === undefined || first === undefined) throw new Error('There are no test blocks');
  const names = new Set(examples.flatMap(({ blocks }) => [...blocks]));
  return blockSpecsOf([{ ...test, blocks: [...names].map((name) => ({ ...first, name })) }]);
}

test('the example the question names is quoted first', () => {
  expect(quoteExamples(examples, everyBlock(), 'play the 12 bar blues')).toMatch(
    new RegExp(`^Example project: ${BLUES}\nStack 1`),
  );
});

test('an example that uses a block of a plugin that is off is not named', () => {
  const blues = examples.find(({ title }) => title === BLUES);
  const specs = new Map(everyBlock());
  specs.delete([...(blues?.blocks ?? [])].at(-1) ?? '');

  expect(quoteExamples(examples, specs, 'play the 12 bar blues')).not.toContain(BLUES);
});
