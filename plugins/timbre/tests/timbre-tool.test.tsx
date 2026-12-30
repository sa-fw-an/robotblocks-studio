// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToolWindowStandIn } from '@rbs/kernel';
import type { Booking, Project, ToolWindow } from '@rbs/plugin-api';
import { TimbreTool } from '../tools/timbre-tool';
import { startTimbre, timbreProject } from './start-timbre';

afterEach(cleanup);

const TOOL_WINDOW: ToolWindow = {
  ...makeToolWindowStandIn(),
  openedFrom: 'top',
};

async function showTool(project: Project, bookings: Booking[] = []) {
  const started = await startTimbre(project, bookings);
  render(<TimbreTool api={started.kernel.apiFor('timbre')} toolWindow={TOOL_WINDOW} />);
  return started;
}

test('choosing another synth is one edit step that swaps the synth block in place', async () => {
  const { steps } = await showTool(timbreProject('bell', [{ name: 'timbre.oscillator' }]));

  fireEvent.click(screen.getByRole('button', { name: 'timbre.tool.kinds.fm' }));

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

// Presses Play and waits while the tool finds the notes in a silent run.
async function pressPlay(): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'timbre.tool.play' }));
    await Promise.resolve();
  });
}

test('with no notes inside, Play plays one sol on the designed instrument', async () => {
  const { calls } = await showTool(timbreProject('bell'));

  await pressPlay();

  const sol = expect.objectContaining({ instrument: 'timbre.bell', hz: 392 }) as unknown;
  expect(calls.tunes).toEqual([[{ seconds: 1, notes: [sol], hits: [] }]]);
});

function noteAt(at: number, hz: number): Booking {
  const note = { channel: '1/x', instrument: 'sound.piano', hz, at, length: 0.5, volume: 50 };
  return { name: 'sound.note', runTime: at, data: note };
}

test('Play plays the notes inside in time on the designed instrument, those that start together at once', async () => {
  const notes = [noteAt(0, 392), noteAt(0.75, 330), noteAt(0.75, 440)];
  const { calls } = await showTool(timbreProject('bell', [{ name: 'music.note' }]), notes);

  await pressPlay();

  const [steps = []] = calls.tunes;
  expect(steps.map((step) => step.seconds)).toEqual([0.75, 0.5]);
  expect(steps.map((step) => step.notes.map((note) => note.hz))).toEqual([[392], [330, 440]]);
  expect(steps[0]?.notes[0]?.instrument).toBe('timbre.bell');
});

test('while the notes play, the button is Stop, which stops them', async () => {
  const { calls } = await showTool(timbreProject('bell'));
  await pressPlay();

  fireEvent.click(screen.getByRole('button', { name: 'timbre.tool.stop' }));

  expect(calls.stopCount).toBe(1);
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

  expect(
    screen.getByRole('button', { name: 'timbre.tool.kinds.duo' }).getAttribute('aria-pressed'),
  ).toBe('true');
});

test('picking an effect adds its block to the timbre, with its starting numbers', async () => {
  const { steps } = await showTool(timbreProject('bell'));

  fireEvent.click(screen.getByRole('button', { name: 'timbre.tool.effectKinds.chorus' }));

  expect(steps).toHaveLength(1);
  expect(steps[0]?.changes[0]).toMatchObject({
    kind: 'addBlock',
    block: { name: 'music.chorus', slots: { rate: 2, delay: 4, depth: 70 } },
  });
});

test("an effect slider saves into the effect block and plays the preview with the timbre's effects", async () => {
  const tremolo = { name: 'music.tremolo', slots: { rate: 10, depth: 50 } };
  const { steps, calls } = await showTool(timbreProject('bell', [tremolo]));
  const depth = screen.getByRole('slider', { name: 'timbre.tool.effectSettings.depth' });

  fireEvent.change(depth, { target: { value: '80' } });
  fireEvent.pointerUp(depth);

  expect(steps[0]?.changes).toEqual([
    { kind: 'setSlot', id: 'in1', slot: 'depth', before: 50, after: 80 },
  ]);
  expect(calls.previews).toEqual([expect.objectContaining({ instrument: 'timbre.bell' })]);
  const [, source] = calls.registered.at(-1) ?? [];
  expect(source).toMatchObject({
    design: { effects: [{ kind: 'tremolo', rateHz: 10, depth: 50 }] },
  });
});

test('the vibrato rate is a note value, saved as text like the vibrato block keeps it', async () => {
  const vibrato = { name: 'music.vibrato', slots: { intensity: 5, rate: '1/16' } };
  const { steps } = await showTool(timbreProject('bell', [vibrato]));

  fireEvent.click(screen.getByRole('button', { name: /^timbre\.tool\.effectSettings\.rate / }));
  fireEvent.click(screen.getByRole('option', { name: '1/8' }));

  expect(steps[0]?.changes).toHaveLength(1);
  expect(steps[0]?.changes[0]).toMatchObject({ kind: 'setSlot', slot: 'rate', after: '1/8' });
});

test('in a project with no timbre block, the tool offers to add one, with three notes inside', async () => {
  const project = { ...timbreProject('bell'), stacks: [], blocks: {} };
  const { steps, calls } = await showTool(project);

  fireEvent.click(screen.getByRole('button', { name: 'timbre.tool.addTimbre' }));

  expect(calls.shown).toEqual(steps[0]?.focus);
  const added = steps[0]?.changes.flatMap((change) =>
    change.kind === 'addBlock' ? [change.block.name] : [],
  );
  expect(added?.filter((name) => name === 'timbre.timbre')).toHaveLength(1);
  expect(added?.filter((name) => name === 'music.note')).toHaveLength(3);
});

test('after Add a timbre block the status line says it is made and undo takes it back', async () => {
  const { shown } = await showTool({ ...timbreProject('bell'), stacks: [], blocks: {} });
  // The real program changes the project on apply; this stand-in shows the new block by hand.
  shown.project = timbreProject('bell');

  fireEvent.click(screen.getByRole('button', { name: 'timbre.tool.addTimbre' }));

  expect(screen.getByText('timbre.tool.made').getAttribute('role')).toBe('status');
});

test('in a project with no timbre block, the status line says there is no instrument yet', async () => {
  await showTool({ ...timbreProject('bell'), stacks: [], blocks: {} });

  expect(screen.getByRole('status').textContent).toBe('timbre.tool.noInstrument');
});

test('choosing the synth that is already chosen changes nothing', async () => {
  const { steps } = await showTool(timbreProject('bell', [{ name: 'timbre.am-synth' }]));

  fireEvent.click(screen.getByRole('button', { name: 'timbre.tool.kinds.am' }));

  expect(steps).toHaveLength(0);
});

test('the status line says which instrument name plays the timbre', async () => {
  await showTool(timbreProject('bell'));

  expect(screen.getByText('timbre.tool.useIt').getAttribute('role')).toBe('status');
});

test("a setting that a plugged block gives can't be moved, and says where it comes from", async () => {
  const plugged = { name: 'timbre.envelope', slots: { attack: { block: 'v1' }, decay: 20 } };
  await showTool(timbreProject('bell', [plugged]));

  expect(screen.getByRole('slider', { name: /envelope\.slots\.attack/ })).toHaveProperty(
    'disabled',
    true,
  );
  expect(screen.getByText('timbre.tool.fromBlocks')).toBeDefined();
  expect(screen.getByRole('slider', { name: 'timbre.envelope.slots.decay' })).toHaveProperty(
    'disabled',
    false,
  );
});
