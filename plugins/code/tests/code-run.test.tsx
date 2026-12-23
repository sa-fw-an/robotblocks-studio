// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeProject } from './make-project';
import { showCode } from './show-code';

afterEach(cleanup);

const ONE_CLEAR = makeProject({ b1: { name: 'turtle.clear' } }, ['b1']);
const TWO_LINES = 'async function a(mouse) {\n  await mouse.penUp();\n  await mouse.clear();\n}';

async function editCode(text: string) {
  const shown = await showCode(ONE_CLEAR);
  fireEvent.click(screen.getByRole('button', { name: 'Edit code' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Code to make into blocks' }), {
    target: { value: text },
  });
  return shown;
}

async function pressPlay() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await Promise.resolve();
  });
}

test('a breakpoint beside a line pauses the run at that line’s block', async () => {
  const { record } = await editCode(TWO_LINES);

  fireEvent.click(screen.getByRole('button', { name: 'Breakpoint on line 3' }));
  await pressPlay();

  const run = record.ran[0];
  const paused = run?.pauseAt.map((id) => run.project.blocks[id]?.name);
  expect(paused).toEqual(['turtle.clear']);
});

test('a line that ends with } takes no breakpoint, and the console says why', async () => {
  await editCode(TWO_LINES);

  fireEvent.click(screen.getByRole('button', { name: 'Breakpoint on line 4' }));

  expect(
    screen.getByRole('button', { name: 'Breakpoint on line 4' }).getAttribute('aria-pressed'),
  ).toBe('false');
  expect(screen.getByRole('log').textContent).toContain('only a line that ends with ; or { can');
});

test('a breakpoint on a line with no block says so when the code plays', async () => {
  await editCode(TWO_LINES);

  fireEvent.click(screen.getByRole('button', { name: 'Breakpoint on line 1' }));
  await pressPlay();

  expect(screen.getByRole('log').textContent).toContain('Line 1 has no block yet');
});

test('paused at a block, its line is marked, and the bar offers Continue, Step and Stop', async () => {
  const { record, sendMessage } = await editCode(TWO_LINES);
  await pressPlay();
  const project = record.ran[0]?.project;
  const clear = Object.entries(project?.blocks ?? {}).find(
    ([, block]) => block.name === 'turtle.clear',
  )?.[0];

  await act(async () => {
    sendMessage('run.paused', { block: clear ?? '' });
    await Promise.resolve();
  });
  fireEvent.click(screen.getByRole('button', { name: 'Step' }));
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));

  expect(
    screen.getByRole('button', { name: 'Breakpoint on line 3' }).hasAttribute('data-paused'),
  ).toBe(true);
  expect(screen.getByRole('status').textContent).toContain('Paused at line 3');
  expect(record.controls).toEqual(['step', 'resume', 'stop']);
});

test('what a print block prints shows with the line of its code', async () => {
  const { sendMessage } = await showCode(
    makeProject({ b1: { name: 'turtle.clear', next: 'b2' }, b2: { name: 'turtle.pen-up' } }, [
      'b1',
    ]),
  );

  await act(async () => {
    sendMessage('logic.printed', { text: 'hello', thread: 1, block: 'b2' });
    await Promise.resolve();
  });

  expect(screen.getByRole('log').textContent).toContain('Line 3: hello');
});

test('text with $ signs in it prints as it is', async () => {
  const { sendMessage } = await showCode(ONE_CLEAR);

  await act(async () => {
    sendMessage('logic.printed', { text: '$$5 $&', thread: 1, block: 'b1' });
    await Promise.resolve();
  });

  expect(screen.getByRole('log').textContent).toContain('Line 2: $$5 $&');
});

test('once the editor closes, a block prints with its line in the code of the blocks', async () => {
  const { record, changeProject, sendMessage } = await editCode(TWO_LINES);
  await pressPlay();
  const ran = record.ran[0]?.project.blocks ?? {};
  const [clear = ''] = Object.keys(ran).filter((id) => ran[id]?.name === 'turtle.clear');
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));
  await changeProject(makeProject({ [clear]: { name: 'turtle.clear' } }, [clear]));

  await act(async () => {
    sendMessage('logic.printed', { text: 'hello', thread: 1, block: clear });
    await Promise.resolve();
  });

  expect(screen.getByRole('log').textContent).toContain('Line 2: hello');
});

test('blocks of a run of edited code never take the id of a block in the project', async () => {
  const { record } = await showCode(makeProject({ code1: { name: 'turtle.clear' } }, ['code1']));
  fireEvent.click(screen.getByRole('button', { name: 'Edit code' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Code to make into blocks' }), {
    target: { value: TWO_LINES },
  });

  await pressPlay();

  const ranIds = Object.keys(record.ran[0]?.project.blocks ?? {});
  expect(ranIds).toHaveLength(2);
  expect(ranIds).not.toContain('code1');
});
