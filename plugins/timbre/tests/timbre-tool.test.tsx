// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { Project, ToolWindow } from '@rbs/plugin-api';
import { TimbreTool } from '../tools/timbre-tool';
import { startTimbre, timbreProject } from './start-timbre';

afterEach(cleanup);

const TOOL_WINDOW: ToolWindow = {
  openedFrom: 'top',
  mode: 'floating',
  saved: undefined,
  save: () => undefined,
  setUnsavedWork: () => undefined,
  close: () => undefined,
};

async function showTool(project: Project) {
  const started = await startTimbre(project);
  render(<TimbreTool api={started.kernel.apiFor('timbre')} toolWindow={TOOL_WINDOW} />);
  return started;
}

test('choosing another synth is one edit step that swaps the synth block in place', async () => {
  const { steps } = await showTool(timbreProject('bell', [{ name: 'timbre.oscillator' }]));

  fireEvent.click(screen.getByRole('radio', { name: 'timbre.tool.kinds.fm' }));

  expect(steps).toHaveLength(1);
  expect(steps[0]?.source).toBe('tool');
  expect(steps[0]?.changes.map((change) => change.kind)).toEqual(['removeBlock', 'addBlock']);
  expect(steps[0]?.changes[1]).toMatchObject({ id: 'in1', block: { name: 'timbre.fm-synth' } });
});

test('dragging a slider changes the project once, when the drag ends', async () => {
  const { steps } = await showTool(timbreProject('bell'));
  const attack = screen.getByRole('slider', { name: 'timbre.envelope.slots.attack' });

  fireEvent.change(attack, { target: { value: '20' } });
  fireEvent.change(attack, { target: { value: '30' } });
  fireEvent.pointerUp(attack);

  expect(steps).toHaveLength(1);
  expect(steps[0]?.changes[0]).toMatchObject({
    kind: 'addBlock',
    block: { name: 'timbre.envelope', slots: { attack: 30, decay: 50, sustain: 60, release: 1 } },
  });
});

test('Play previews the designed instrument at sol', async () => {
  const { calls } = await showTool(timbreProject('bell'));

  fireEvent.click(screen.getByRole('button', { name: 'timbre.tool.play' }));

  expect(calls.previews).toEqual([expect.objectContaining({ instrument: 'timbre.bell', hz: 392 })]);
});

test('each filter has its own row, and removing one is one edit step', async () => {
  const filter = {
    name: 'timbre.filter',
    slots: { type: 'lowpass', rolloff: -12, frequency: 800 },
  };
  const { steps } = await showTool(timbreProject('bell', [filter, filter]));

  fireEvent.click(screen.getAllByRole('button', { name: 'timbre.tool.remove' })[1] as HTMLElement);

  expect(steps).toHaveLength(1);
  expect(steps[0]?.changes).toContainEqual(
    expect.objectContaining({ kind: 'removeBlock', id: 'in2' }),
  );
});

test('after an undo the tool shows the project as it is again', async () => {
  const { kernel, shown } = await showTool(timbreProject('bell', [{ name: 'timbre.am-synth' }]));

  shown.project = timbreProject('bell', [{ name: 'timbre.duo-synth' }]);
  await act(async () => {
    kernel.messages.send('program.changed', {});
    await Promise.resolve();
  });

  expect(screen.getByRole('radio', { name: 'timbre.tool.kinds.duo' })).toHaveProperty(
    'checked',
    true,
  );
});

test('in a project with no timbre block, the tool offers to add one', async () => {
  const project = { ...timbreProject('bell'), stacks: [], blocks: {} };
  const { steps } = await showTool(project);

  fireEvent.click(screen.getByRole('button', { name: 'timbre.tool.addTimbre' }));

  expect(steps[0]?.changes.map((change) => change.kind)).toEqual(['addBlock', 'addStack']);
});
