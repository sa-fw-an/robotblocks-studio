// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import { afterEach, expect, test } from 'vitest';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import type { Groove } from '../../music/services';
import { GrooveView } from '../groove-view';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };

afterEach(() => {
  cleanup();
});

// Shows the Groove tool with a stand-in for music's service, which writes down what it is asked.
async function showGroove(groove: Groove, stacks = [{ top: 's1', x: 0, y: 0 }]) {
  const asked: unknown[][] = [];
  const service = {
    read: () => groove,
    drag: (dragged: Groove) => asked.push(['drag', dragged]),
    save: (saved: Groove) => asked.push(['save', saved]),
    cancelDrag: () => asked.push(['cancel']),
  };
  const base = makeBaseStandIns();
  base.findText = makeFindWords({ groove: english });
  base.engine = { ...base.engine, status: () => 'stopped' };
  base.program = { ...base.program, read: () => ({ ...EMPTY_PROJECT, stacks }) };
  const kernel = await startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makePlugin('tools'),
      makeServicePlugin('music', { 'music.groove': service }),
    ],
    [info.name],
    base,
  );
  render(<GrooveView api={kernel.apiFor('groove')} toolWindow={makeToolWindowStandIn()} />);
  return asked;
}

const slider = (name: string) => screen.getByRole('slider', { name });
const button = (name: string) => screen.getByRole('button', { name });

test('a slider changes its own part of the groove and keeps the other', async () => {
  const asked = await showGroove({ swing: 30, humanTouch: 70 });

  fireEvent.change(slider('Swing'), { target: { value: 60 } });
  fireEvent.pointerUp(slider('Swing'));
  fireEvent.change(slider('Human touch'), { target: { value: 10 } });
  fireEvent.keyUp(slider('Human touch'));

  expect(asked).toEqual([
    ['drag', { swing: 60, humanTouch: 70 }],
    ['save', { swing: 60, humanTouch: 70 }],
    ['drag', { swing: 30, humanTouch: 10 }],
    ['save', { swing: 30, humanTouch: 10 }],
  ]);
});

test('one press puts both sliders back to 0', async () => {
  const asked = await showGroove({ swing: 30, humanTouch: 70 });

  fireEvent.click(button('Back to 0'));

  expect(asked).toEqual([['save', { swing: 0, humanTouch: 0 }]]);
});

test('with both at 0 there is nothing to put back, and the status line says so', async () => {
  await showGroove({ swing: 0, humanTouch: 0 });

  expect(button('Back to 0').hasAttribute('disabled')).toBe(true);
  expect(screen.getByText(english.status.straight)).toBeDefined();
});

test('an empty project says what to do, and Play waits', async () => {
  await showGroove({ swing: 0, humanTouch: 0 }, []);

  expect(button('Play').hasAttribute('disabled')).toBe(true);
  expect(screen.getByText(english.status.none)).toBeDefined();
});
