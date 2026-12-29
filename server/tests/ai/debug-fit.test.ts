import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { loadBlockSpecs } from '../../ai/block-specs.ts';
import { MOST_REQUEST_TOKENS, requestTokens, shortenProject } from '../../ai/debug-fit.ts';
import { makeDebugTool } from '../../ai/debug-tool.ts';
import { loadKnowledge } from '../../ai/knowledge.ts';
import type { ModelRequest } from '../../ai/model-types.ts';
import type { JsonValue } from '../../json.ts';
import { projectWith, TEST_SPECS } from './test-blocks.ts';

// What the app sends for the 12-bar blues example: its guide, its code and its project file. Our own
// file, saved from the app, so it is a JSON object.
const BLUES_ASK = JSON.parse(
  readFileSync(new URL('blues-ask.json', import.meta.url), 'utf8'),
) as Record<string, JsonValue>;
const HINT = [{ role: 'learner', text: 'Give me a hint' }];

// 60 actions of 20 notes each: far more than fits.
function bigProject(): JsonValue {
  const blocks: Record<string, JsonValue> = {};
  const tops = [...Array(60).keys()].map((stack) => `a${String(stack)}`);
  for (const top of tops) {
    blocks[top] = { name: 'logic.action', slots: { name: top }, inside: { do: `${top}n0` } };
    for (let note = 0; note < 20; note += 1) {
      const next = note < 19 ? `${top}n${String(note + 1)}` : null;
      blocks[`${top}n${String(note)}`] = {
        name: 'music.note',
        slots: { value: '1/4' },
        inside: { do: `${top}p${String(note)}` },
        next,
      };
      blocks[`${top}p${String(note)}`] = {
        name: 'music.pitch',
        slots: { pitch: { name: 'sol', octave: 4 } },
      };
    }
  }
  return projectWith(tops, blocks);
}

// A refused request counts as too big.
function tokensOf(request: ModelRequest | undefined): number {
  return request === undefined ? Infinity : requestTokens(request);
}

test("the Helper's hint for the 12-bar blues example fits under the request limit", () => {
  const debugTool = makeDebugTool(loadBlockSpecs(), loadKnowledge());

  const request = debugTool.toSmallRequest?.({ ...BLUES_ASK, messages: HINT });

  expect(tokensOf(request)).toBeLessThanOrEqual(MOST_REQUEST_TOKENS);
});

test('an oversized project is shortened and sent, not refused', () => {
  const debugTool = makeDebugTool(TEST_SPECS, loadKnowledge());
  const code = 'await mouse.forward(100);\n'.repeat(700);

  const request = debugTool.toSmallRequest?.({
    guide: '',
    code,
    error: '',
    project: bigProject(),
    messages: HINT,
  });

  expect(tokensOf(request)).toBeLessThanOrEqual(MOST_REQUEST_TOKENS);
  expect(request?.messages[0]?.text).toContain('… and 52 more stacks');
});

test('a shortened project keeps each stack with its heading and first lines', () => {
  const stack = ['Stack 1 (runs when Play is pressed):', 'a', 'b', 'c', 'd', 'e', 'f'].join('\n');

  expect(shortenProject(stack)).toBe(
    'Stack 1 (runs when Play is pressed):\na\nb\nc\nd\n  … and 2 more lines',
  );
});

test('a project of a few endless lines is cut until the whole prompt fits', () => {
  const debugTool = makeDebugTool(loadBlockSpecs(), loadKnowledge());
  const name = 'word '.repeat(100_000);
  const stacks = [...Array(8).keys()].map((stack) => `a${String(stack)}`);
  const project = projectWith(
    stacks,
    Object.fromEntries(stacks.map((stack) => [stack, { name: 'logic.action', slots: { name } }])),
  );
  const long = 'x'.repeat(200).concat('\n').repeat(90);

  const request = debugTool.toSmallRequest?.({
    guide: long,
    code: long,
    borrowCode: long,
    error: 'e'.repeat(1_000),
    project,
    messages: [{ role: 'learner', text: 'h'.repeat(2_000) }],
  });

  expect(tokensOf(request)).toBeLessThanOrEqual(MOST_REQUEST_TOKENS);
});
