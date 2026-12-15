import { expect, test } from 'vitest';
import { CHILD_SAFE_RULES } from '../ai/child-safe.ts';
import { debugTool, splitProgram } from '../ai/debug-tool.ts';

const GUIDE = '## turtle\nawait mouse.forward(100); // steps';
const CHAT = [{ role: 'learner', text: 'Make a square' }];
const PROGRAM = 'async function stack1(mouse) {\n  await mouse.forward(100);\n}';

test('the system prompt holds the child-safe rules, the code language and the guide the app sent', () => {
  const request = debugTool.toRequest({ guide: GUIDE, code: '', error: '', messages: CHAT });

  expect(request?.system.startsWith(CHILD_SAFE_RULES)).toBe(true);
  expect(request?.system).toContain('async function stack1(mouse)');
  expect(request?.system).toContain(GUIDE);
});

test('the open project and its error come first, then the chat, with the AI as the model', () => {
  const request = debugTool.toRequest({
    guide: GUIDE,
    code: PROGRAM,
    error: 'music.note failed with emptySlot',
    messages: [...CHAT, { role: 'ai', text: 'Done.' }, { role: 'learner', text: 'Faster' }],
  });

  const [project, , ...chat] = request?.messages ?? [];
  expect(project?.text).toContain(PROGRAM);
  expect(project?.text).toContain('music.note failed with emptySlot');
  expect(chat).toEqual([
    { role: 'user', text: 'Make a square' },
    { role: 'assistant', text: 'Done.' },
    { role: 'user', text: 'Faster' },
  ]);
});

test('a chat that is empty, ends with the AI, or has a message too long is refused', () => {
  const body = { guide: GUIDE, code: '', error: '' };
  const tooLong = [{ role: 'learner', text: 'x'.repeat(2_001) }];

  expect(debugTool.toRequest({ ...body, messages: [] })).toBeUndefined();
  expect(debugTool.toRequest({ ...body, messages: [{ role: 'ai', text: 'Hi' }] })).toBeUndefined();
  expect(debugTool.toRequest({ ...body, messages: tooLong })).toBeUndefined();
  expect(debugTool.toRequest({ code: '', error: '', messages: CHAT })).toBeUndefined();
});

test('a program in a fenced block is split from the words, and words alone stay words', () => {
  const text = `Here is a square.\n\n\`\`\`js\n${PROGRAM}\n\`\`\``;

  expect(splitProgram(text)).toEqual({ answer: 'Here is a square.', code: PROGRAM });
  expect(splitProgram('Look at the repeat block.')).toEqual({
    answer: 'Look at the repeat block.',
  });
  expect(splitProgram('Try `forward`:\n```js\nmouse.forward(1)\n```')).not.toHaveProperty('code');
});

test('the reply holds the program only when there is one', () => {
  expect(debugTool.toReply('Look at repeat.')).toEqual({
    status: 200,
    body: { answer: 'Look at repeat.' },
  });
  expect(debugTool.toReply(`A square.\n\`\`\`js\n${PROGRAM}\n\`\`\``)).toEqual({
    status: 200,
    body: { answer: 'A square.', code: PROGRAM },
  });
});

test('a program with a common mistake is a problem to ask about once more, and still goes to the app after', () => {
  const text = 'A square.\n```js\nasync function stack1(mouse) {\n  const size = 100;\n}\n```';

  expect(debugTool.toReply(text)).toHaveProperty('problem');
  expect(debugTool.toReplyAnyway?.(text).body).toHaveProperty('code');
});
