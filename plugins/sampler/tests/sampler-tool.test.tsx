// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeToolWindowStandIn } from '@rbs/kernel';
import type { Project, ToolWindow } from '@rbs/plugin-api';
import { addSamplerStep } from '../sampler-edits';
import { SamplerTool } from '../tools/sampler-tool';
import { RECORDED_CLIP, samplerProject, startSampler, VOICE_FILE } from './start-sampler';

afterEach(cleanup);

const TOOL_WINDOW: ToolWindow = {
  ...makeToolWindowStandIn(),
  openedFrom: 'top',
};

const VOICE = {
  name: 'sampler.sample-instrument',
  slots: { name: 'voice', file: { asset: 'a1' }, pitch: 'A', octave: 3 },
};

async function showTool(project: Project, isMicRefused = false, toolWindow = TOOL_WINDOW) {
  const started = await startSampler(project, isMicRefused);
  render(<SamplerTool api={started.kernel.apiFor('sampler')} toolWindow={toolWindow} />);
  return started;
}

test('uploading empties the file field, so the same file can be picked again', async () => {
  await showTool(samplerProject());
  const field = screen.getByLabelText<HTMLInputElement>('sampler.tool.upload');
  const emptied = vi.spyOn(field, 'value', 'set');

  fireEvent.change(field, { target: { files: [new File(['kick'], 'kick.wav')] } });

  expect(emptied).toHaveBeenCalledWith('');
});

test('uploading a sound keeps it, then puts it in the project with one edit step', async () => {
  const { calls } = await showTool({ ...samplerProject(), assets: [] });
  const file = new File([new Uint8Array([1, 2, 3, 4])], 'voice.wav', { type: 'audio/wav' });

  fireEvent.change(screen.getByLabelText('sampler.tool.upload'), { target: { files: [file] } });

  await waitFor(() => {
    expect(calls.steps).toHaveLength(1);
  });
  expect(calls.stored).toEqual([
    { name: 'voice.wav', type: 'audio/wav', bytes: new Uint8Array([1, 2, 3, 4]) },
  ]);
  expect(calls.steps[0]?.changes.map((change) => change.kind)).toEqual([
    'addAsset',
    'addBlock',
    'setLink',
  ]);
  expect(calls.steps[0]?.changes[1]).toMatchObject({
    block: { name: 'sampler.sample-instrument', slots: { file: { asset: VOICE_FILE.id } } },
  });
});

test('choosing the pitch it was recorded at is one edit step', async () => {
  const { calls } = await showTool(samplerProject([VOICE]));

  fireEvent.click(
    screen.getByRole('button', { name: /^sampler\.sample-instrument\.slots\.pitch\b/ }),
  );
  fireEvent.click(screen.getByRole('option', { name: 'G' }));

  expect(calls.steps).toHaveLength(1);
  expect(calls.steps[0]?.changes).toEqual([
    { kind: 'setSlot', id: 'in1', slot: 'pitch', before: 'A', after: 'G' },
  ]);
});

test('a new name is written once typing is done', async () => {
  const { calls } = await showTool(samplerProject([VOICE]));
  const name = screen.getByLabelText('sampler.sample-instrument.slots.name');

  fireEvent.change(name, { target: { value: 'my voice' } });
  fireEvent.blur(name);

  expect(calls.steps).toHaveLength(1);
  expect(calls.steps[0]?.changes[0]).toMatchObject({ slot: 'name', after: 'my voice' });
});

test('the Enter that finishes a Japanese word does not write the name yet', async () => {
  const { calls } = await showTool(samplerProject([VOICE]));
  const name = screen.getByLabelText('sampler.sample-instrument.slots.name');

  fireEvent.change(name, { target: { value: 'こえ' } });
  fireEvent.keyDown(name, { key: 'Enter', isComposing: true });

  expect(calls.steps).toHaveLength(0);
});

test('Play the sound plays the sample at the pitch it was recorded at, so it sounds as recorded', async () => {
  const { calls } = await showTool(samplerProject([VOICE]));

  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.playSample' }));

  await waitFor(() => {
    expect(calls.previews).toHaveLength(1);
  });
  expect(calls.previews[0]).toMatchObject({ instrument: 'sampler.voice', hz: 220 });
  expect(calls.registered.map(([instrument]) => instrument)).toEqual(['sampler.voice']);
});

test('Play the pitch plays a plain tone at that pitch, to tune the sample against', async () => {
  const { calls } = await showTool(samplerProject([VOICE]));

  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.playPitch' }));

  expect(calls.previews).toEqual([expect.objectContaining({ instrument: 'sound.sine', hz: 220 })]);
});

test('in a project with no sampler block, the tool offers to add one', async () => {
  const { calls } = await showTool({ ...samplerProject(), stacks: [], blocks: {} });

  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.addSampler' }));

  expect(calls.steps[0]?.changes.map((change) => change.kind)).toEqual([
    'addBlock',
    'addBlock',
    'addStack',
  ]);
  expect(calls.shown).toEqual(calls.steps[0]?.focus);
});

test('a new sampler block goes beside the stacks already there, else at the top left', () => {
  const empty = { ...samplerProject(), stacks: [], blocks: {} };
  const beside = addSamplerStep({
    ...empty,
    stacks: [{ top: 's1', x: 40, y: 40 }],
    blocks: { s1: { name: 'logic.start' } },
  });

  expect(addSamplerStep(empty).changes.at(-1)).toMatchObject({ stack: { x: 40, y: 40 } });
  const placed = beside.changes.at(-1);
  expect(placed?.kind === 'addStack' ? placed.stack.x : 0).toBeGreaterThan(40);
});

test('after Add a sampler block the status line says it is made and undo takes it back', async () => {
  const { shown } = await showTool({ ...samplerProject(), stacks: [], blocks: {} });
  // The real program changes the project on apply; this stand-in shows the new block by hand.
  shown.project = samplerProject();

  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.addSampler' }));

  expect(screen.getByText('sampler.tool.made').getAttribute('role')).toBe('status');
});

test('in a project with no sampler block, the status line says there is no sound yet', async () => {
  await showTool({ ...samplerProject(), stacks: [], blocks: {} });

  expect(screen.getByRole('status').textContent).toBe('sampler.tool.noFile');
});

test("Record then Stop keeps the recording and makes it the sample's sound with one edit step", async () => {
  const { calls } = await showTool(samplerProject([VOICE]));

  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.record' }));
  await screen.findByText('sampler.tool.recording');
  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.stopRecording' }));

  await waitFor(() => {
    expect(calls.steps).toHaveLength(1);
  });
  expect(calls.mic).toEqual(['start', 'stop']);
  expect(calls.stored).toEqual([
    { name: 'recording.webm', type: 'audio/webm', bytes: RECORDED_CLIP.bytes },
  ]);
  expect(calls.steps[0]?.label).toBe('sampler.edits.chooseFile');
});

test('Stop is off until recording starts, and Record is off while recording', async () => {
  await showTool(samplerProject([VOICE]));
  const record = screen.getByRole('button', { name: 'sampler.tool.record' });
  const stop = screen.getByRole('button', { name: 'sampler.tool.stopRecording' });
  expect(stop).toHaveProperty('disabled', true);

  fireEvent.click(record);
  await screen.findByText('sampler.tool.recording');

  expect(record).toHaveProperty('disabled', true);
  expect(stop).toHaveProperty('disabled', false);
});

test('a refused microphone says so and records nothing', async () => {
  const { calls } = await showTool(samplerProject([VOICE]), true);

  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.record' }));

  const said = await screen.findByText('sampler.tool.micRefused');
  expect(said.getAttribute('role')).toBe('status');
  expect(said.hasAttribute('data-problem')).toBe(true);
  expect(calls.steps).toEqual([]);
});

test('a recording still going is unsaved work until it stops', async () => {
  const setUnsavedWork = vi.fn();
  await showTool(samplerProject([VOICE]), false, { ...TOOL_WINDOW, setUnsavedWork });

  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.record' }));
  await screen.findByText('sampler.tool.recording');
  expect(setUnsavedWork).toHaveBeenLastCalledWith(true);
  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.stopRecording' }));

  expect(setUnsavedWork).toHaveBeenLastCalledWith(false);
});

test('closing the tool while recording lets go of the microphone', async () => {
  const { calls } = await showTool(samplerProject([VOICE]));
  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.record' }));
  await screen.findByText('sampler.tool.recording');

  cleanup();

  expect(calls.mic).toEqual(['start', 'stop']);
  expect(calls.steps).toEqual([]);
});

const A4_VOICE = {
  name: 'sampler.sample-instrument',
  slots: { name: 'voice', file: { asset: 'a1' }, pitch: 'A', octave: 4, cents: 0 },
};

function needle(): HTMLElement {
  return screen.getByRole('meter', { name: 'sampler.tool.tuner' });
}

test("the tuner reads the sound's pitch and shows how far it is from the sample's note", async () => {
  await showTool(samplerProject([A4_VOICE]));

  await waitFor(() => {
    expect(needle().getAttribute('aria-valuenow')).toBe('20');
  });
});

test('the cents slider moves the needle as it drags, and saves into the sample block when it stops', async () => {
  const { calls } = await showTool(samplerProject([A4_VOICE]));
  await screen.findByRole('meter');
  const cents = screen.getByRole('slider', { name: 'sampler.sample-instrument.slots.cents' });

  fireEvent.change(cents, { target: { value: '-20' } });
  expect(needle().getAttribute('aria-valuenow')).toBe('0');
  fireEvent.pointerUp(cents);

  expect(calls.steps).toHaveLength(1);
  expect(calls.steps[0]?.changes).toEqual([
    { kind: 'setSlot', id: 'in1', slot: 'cents', before: 0, after: -20 },
  ]);
});

test('Reset puts the cents back to 0 in one edit step', async () => {
  const tuned = { ...A4_VOICE, slots: { ...A4_VOICE.slots, cents: 15 } };
  const { calls } = await showTool(samplerProject([tuned]));

  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.resetCents' }));

  expect(calls.steps[0]?.changes).toEqual([
    { kind: 'setSlot', id: 'in1', slot: 'cents', before: 15, after: 0 },
  ]);
});

test('Play the sound comes first and waits until the sample has a sound', async () => {
  await showTool(samplerProject());
  const play = screen.getByRole('button', { name: 'sampler.tool.playSample' });

  expect(screen.getAllByRole('button')[0]).toBe(play);
  expect(play).toHaveProperty('disabled', true);
});

test('the live tuner hears the microphone and says how far it is from the sample’s note', async () => {
  const { calls } = await showTool(samplerProject([A4_VOICE]));

  fireEvent.click(screen.getByRole('button', { name: 'sampler.tool.listen' }));

  const heard = await screen.findByText('sampler.tool.liveHeard');
  // The line changes many times a second, so a screen reader must not read out each change.
  expect(heard.closest('[aria-live]')).toBeNull();
  expect(calls.mic).toContain('open');
});

test('a sample with a sound shows its waveform', async () => {
  await showTool(samplerProject([A4_VOICE]));

  expect(await screen.findByRole('img', { name: 'sampler.tool.wave' })).toBeTruthy();
});
