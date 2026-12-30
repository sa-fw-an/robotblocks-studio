// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import {
  ROW,
  SIGNED_IN,
  TRACKED,
  fakeServer,
  showPlanet,
  storeMemory,
  travelPanel,
} from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const MINE = { data: [{ ...ROW, repoName: 'my-tune', projectName: 'My tune', remixedFrom: '' }] };
const ANSWERS = {
  '/commitHistory': [],
  '/openPR': [],
  '/mine': MINE,
  '/tagManifest': { data: {} },
};

async function pressInTimeTravel(words: string) {
  const button = await within(travelPanel()).findByRole('button', { name: words });
  fireEvent.click(button);
}

test('Edit details starts with the words on Planet, and can clear them', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const calls = fakeServer({ ...ANSWERS, '/details': { success: true } });
  await showPlanet({ shown: 'mine' });
  await pressInTimeTravel('Edit details…');

  const description = await screen.findByLabelText<HTMLTextAreaElement>('Description');
  expect(description.value).toBe('Drops');
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: ' New name ' } });
  fireEvent.change(description, { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'calm' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByText('Details saved.')).toBeTruthy();
  expect(calls.find((call) => call.path === '/details')).toEqual({
    path: '/details',
    method: 'PUT',
    token: 't1',
    body: { repoName: 'my-tune', projectName: 'New name', description: '', tags: ['loop'] },
  });
});

test('when the words on Planet can not be read, Edit details says why and sends nothing', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const calls = fakeServer({ ...ANSWERS, '/mine': { status: 500, json: {} } });
  await showPlanet({ shown: 'mine' });
  await pressInTimeTravel('Edit details…');

  const dialog = screen.getByRole('dialog', { name: 'Edit details' });
  expect(await within(dialog).findByText(/Something went wrong on the server/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(calls.some((call) => call.path === '/details')).toBe(false);
});

test('Delete for good asks first, then the project is gone from My Projects', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const calls = fakeServer({ ...ANSWERS, '/delete': { success: true } });
  const { planet } = await showPlanet({ shown: 'mine' });
  await pressInTimeTravel('Delete for good…');
  const question = screen.getByRole('alertdialog', { name: 'Delete this project from Planet?' });
  expect(calls.some((call) => call.path === '/delete')).toBe(false);
  fireEvent.click(within(question).getByRole('button', { name: 'Delete' }));

  await waitFor(() => {
    expect(planet.readMemory().mine).toEqual([]);
  });
  expect(calls.find((call) => call.path === '/delete')?.body).toEqual({ repoName: 'my-tune' });
});

test('a project that could not be deleted stays in My Projects', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({ ...ANSWERS, '/delete': { status: 500, json: {} } });
  const { planet } = await showPlanet({ shown: 'mine' });
  await pressInTimeTravel('Delete for good…');
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

  expect(await screen.findByText(/Something went wrong on the server/)).toBeTruthy();
  expect(planet.readMemory().mine).toHaveLength(1);
});

test('a session that ended asks to sign in instead of leaving Edit details stuck', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({ ...ANSWERS, '/mine': { status: 401, json: {} } });
  const { planet } = await showPlanet({ shown: 'mine' });
  await pressInTimeTravel('Edit details…');

  await waitFor(() => {
    expect(planet.readSignIn()).not.toBeNull();
  });
  expect(screen.queryByRole('dialog', { name: 'Edit details' })).toBeNull();
});

test('closing Edit details puts the focus back on its button', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer(ANSWERS);
  await showPlanet({ shown: 'mine' });
  const button = await within(travelPanel()).findByRole('button', { name: 'Edit details…' });
  button.focus();
  fireEvent.click(button);
  await screen.findByLabelText('Description');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  await waitFor(() => {
    expect(document.activeElement).toBe(button);
  });
});

test('a project that is deleted already leaves My Projects too', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({ ...ANSWERS, '/delete': { status: 404, json: {} } });
  const { planet } = await showPlanet({ shown: 'mine' });
  await pressInTimeTravel('Delete for good…');
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

  await waitFor(() => {
    expect(planet.readMemory().mine).toEqual([]);
  });
});

test('Enter in the tag box adds the tag and keeps the form open', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer(ANSWERS);
  await showPlanet({ shown: 'mine' });
  await pressInTimeTravel('Edit details…');
  const box = await screen.findByLabelText<HTMLInputElement>('New tag');
  fireEvent.change(box, { target: { value: 'happy tune' } });
  fireEvent.keyDown(box, { key: 'Enter' });

  const chip = screen.getByRole('button', { name: 'happy-tune' });
  expect(chip.getAttribute('aria-pressed')).toBe('true');
  // A picked tag shows a cross, and a press takes it off.
  expect(chip.querySelector('svg')).not.toBeNull();
  fireEvent.click(chip);
  expect(screen.queryByRole('button', { name: 'happy-tune' })).toBeNull();
  expect(box.value).toBe('');
});

const NO = { status: 500, json: {} };

test('a form the server refuses stays open with its words, says why, and closes once they are taken', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const answers: Parameters<typeof fakeServer>[0] = { ...ANSWERS, '/details': NO };
  fakeServer(answers);
  await showPlanet({ shown: 'mine' });
  await pressInTimeTravel('Edit details…');
  const description = await screen.findByLabelText<HTMLTextAreaElement>('Description');
  fireEvent.change(description, { target: { value: 'New words' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  const dialog = screen.getByRole('dialog', { name: 'Edit details' });
  expect(within(dialog).getByText('Working…')).toBeTruthy();
  expect(await within(dialog).findByText(/Something went wrong on the server/)).toBeTruthy();
  expect(description.value).toBe('New words');
  answers['/details'] = { success: true };
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  await waitFor(() => {
    expect(screen.queryByRole('dialog', { name: 'Edit details' })).toBeNull();
  });
});

test('a moment that could not be saved keeps its note in the box', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({ ...ANSWERS, '/edit': NO });
  const { notify } = await showPlanet({ shown: 'menu' });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Save this moment…' }));
  const note = screen.getByLabelText<HTMLInputElement>('What did you change?');
  fireEvent.change(note, { target: { value: 'Faster' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save moment' }));

  expect(await screen.findByText(/Something went wrong on the server/)).toBeTruthy();
  expect(note.value).toBe('Faster');
  expect(notify).not.toHaveBeenCalled();
});
