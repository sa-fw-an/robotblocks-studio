// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import {
  LIST,
  ROW,
  SIGNED_IN,
  TRACKED,
  fakeServer,
  showPlanet,
  storeMemory,
  storedMemory,
} from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const PASSWORD = 'purple drum river';
const SESSION = { username: 'ana', token: 't1' };
const NEW_ACCOUNT = { ...SESSION, recoveryCode: 'AAAA-BBBB' };
const NOT_SIGNED_IN = { status: 401, json: { error: 'sign-in' } };

function type(dialog: HTMLElement, label: string, value: string): void {
  fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
}

function press(place: HTMLElement, name: string): void {
  fireEvent.click(within(place).getByRole('button', { name }));
}

function submit(dialog: HTMLElement): void {
  fireEvent.submit(dialog);
}

async function saveMoment(): Promise<void> {
  fireEvent.click(screen.getByRole('menuitem', { name: 'Save this moment…' }));
  fireEvent.change(screen.getByLabelText('What did you change?'), { target: { value: 'Faster' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save moment' }));
  await screen.findByRole('dialog', { name: 'Sign in to Planet' });
}

function signInDialog(): HTMLElement {
  return screen.getByRole('dialog', { name: 'Sign in to Planet' });
}

test('browsing asks for no account', async () => {
  const calls = fakeServer(LIST);
  await showPlanet();
  await screen.findByRole('button', { name: /Rain song/ });

  expect(screen.queryByRole('dialog', { name: 'Sign in to Planet' })).toBeNull();
  expect(calls.every((call) => call.token === undefined)).toBe(true);
});

test('Track my project asks for an account, shows the recovery code once, then tracks', async () => {
  const calls = fakeServer({
    '/account/signUp': NEW_ACCOUNT,
    '/mine': { data: [] },
    '/create': { success: true, repository: 'Song' },
  });
  const { planet } = await showPlanet({ shown: 'menu' });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Track my project…' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Song' } });
  await screen.findByText('Its blocks show in place of a picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Start tracking' }));
  const dialog = await screen.findByRole('dialog', { name: 'Sign in to Planet' });

  press(within(dialog).getByRole('group'), 'Create account');
  type(dialog, 'Username', 'Ana');
  type(dialog, 'Password', PASSWORD);
  submit(dialog);

  const code = await screen.findByRole('dialog', { name: 'Keep your recovery code' });
  expect(within(code).getByLabelText<HTMLInputElement>('Recovery code').value).toBe('AAAA-BBBB');
  expect(JSON.stringify(storedMemory())).not.toContain('AAAA-BBBB');
  expect(calls.some((call) => call.path === '/create')).toBe(false);
  // The code shows only this once, so Escape does not put it away.
  fireEvent.keyDown(code, { key: 'Escape' });
  expect(screen.getByRole('dialog', { name: 'Keep your recovery code' })).toBe(code);
  press(code, 'I saved it');

  await vi.waitFor(() => {
    expect(planet.readMemory().mine[0]).toMatchObject({ title: 'Song', account: 'ana' });
  });
  expect(calls.find((call) => call.path === '/create')).toMatchObject({
    body: { projectName: 'Song' },
    token: 't1',
  });
});

test('when the session ended, it asks to sign in again as the same person, then saves the same moment', async () => {
  storeMemory({ account: { username: 'ana', token: 'old' }, mine: [TRACKED] });
  const answers = { '/edit': NOT_SIGNED_IN, '/account/signIn': SESSION, '/mine': NOT_SIGNED_IN };
  fakeServer(answers);
  await showPlanet({ shown: 'menu' });
  await saveMoment();
  expect(within(signInDialog()).getByText(/Your session ended/)).toBeTruthy();
  expect(within(signInDialog()).getByLabelText<HTMLInputElement>('Username').value).toBe('ana');

  const calls = fakeServer({
    '/account/signIn': SESSION,
    '/mine': { data: [{ ...ROW, repoName: 'my-tune', maker: 'ana' }] },
    '/edit': { message: 'ok' },
  });
  type(signInDialog(), 'Password', PASSWORD);
  submit(signInDialog());

  await vi.waitFor(() => {
    expect(calls.find((call) => call.path === '/edit')).toMatchObject({
      body: { repoName: 'my-tune', commitMessage: 'Faster' },
      token: 't1',
    });
  });
});

test('Share asks to sign in when the session ended before its words came', async () => {
  storeMemory({ account: { username: 'ana', token: 'old' }, mine: [TRACKED] });
  fakeServer({ '/commitHistory': [], '/openPR': [], '/mine': NOT_SIGNED_IN });
  await showPlanet({ shown: 'mine' });

  fireEvent.click(await screen.findByRole('button', { name: 'Share on Planet…' }));

  expect(await screen.findByRole('dialog', { name: 'Sign in to Planet' })).toBeTruthy();
});

test('an account on its way can not be cancelled, so its recovery code is always shown', async () => {
  fakeServer({ ...LIST, '/account/signUp': NEW_ACCOUNT });
  await showPlanet();
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  press(within(signInDialog()).getByRole('group'), 'Create account');
  type(signInDialog(), 'Username', 'ana');
  type(signInDialog(), 'Password', PASSWORD);
  submit(signInDialog());

  press(signInDialog(), 'Cancel');

  expect(await screen.findByDisplayValue('AAAA-BBBB')).toBeTruthy();
});

test('a wrong password says so and keeps what was typed', async () => {
  fakeServer({
    ...LIST,
    '/account/signIn': { status: 403, json: { error: 'wrong-name-or-password' } },
  });
  await showPlanet();
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  type(signInDialog(), 'Username', 'ana');
  type(signInDialog(), 'Password', 'wrong password');
  submit(signInDialog());

  expect(await screen.findByText('The username or the password is not right.')).toBeTruthy();
  expect(within(signInDialog()).getByLabelText<HTMLInputElement>('Username').value).toBe('ana');
});

test('an empty box and a short new password are said in the app’s own words, and nothing is sent', async () => {
  const calls = fakeServer(LIST);
  await showPlanet();
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(signInDialog()).toHaveProperty('noValidate', true);
  submit(signInDialog());
  expect(within(signInDialog()).getByRole('alert').textContent).toBe('Fill in every box first.');

  press(within(signInDialog()).getByRole('group'), 'Create account');
  type(signInDialog(), 'Username', 'ana');
  type(signInDialog(), 'Password', 'short');
  submit(signInDialog());

  expect(within(signInDialog()).getByRole('alert').textContent).toBe(
    'Password: use at least 8 characters.',
  );
  expect(calls.some((call) => call.path.startsWith('/account/'))).toBe(false);
});

test('a forgotten password is set again with the recovery code, which gives a new code', async () => {
  const calls = fakeServer({
    ...LIST,
    '/account/recover': NEW_ACCOUNT,
    '/mine': { data: [] },
  });
  await showPlanet();
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  press(signInDialog(), 'Forgot your password?');
  const dialog = screen.getByRole('dialog', { name: 'Forgot your password?' });
  type(dialog, 'Username', 'ana');
  type(dialog, 'Recovery code', 'old code');
  type(dialog, 'New password', PASSWORD);
  submit(dialog);

  expect(await screen.findByDisplayValue('AAAA-BBBB')).toBeTruthy();
  expect(calls.find((call) => call.path === '/account/recover')?.body).toEqual({
    username: 'ana',
    recoveryCode: 'old code',
    newPassword: PASSWORD,
  });
});

test('browsers and password managers know each box, and the password can be shown', async () => {
  fakeServer(LIST);
  await showPlanet();
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  const box = (label: string) => within(signInDialog()).getByLabelText<HTMLInputElement>(label);

  expect(box('Username').autocomplete).toBe('username');
  expect(box('Password').autocomplete).toBe('current-password');
  expect(box('Password').type).toBe('password');
  press(signInDialog(), 'Show the password');
  expect(box('Password').type).toBe('text');
  press(within(signInDialog()).getByRole('group'), 'Create account');
  expect(box('Password').autocomplete).toBe('new-password');
});

async function openAccount(): Promise<HTMLElement> {
  fireEvent.click(screen.getByRole('button', { name: /^ana, Your account$/ }));
  return screen.findByRole('dialog', { name: 'Your account' });
}

test('signing out ends the session on the server and hides the projects of the account', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const calls = fakeServer({ '/account/signOut': { success: true } });
  await showPlanet({ shown: 'mine' });

  press(await openAccount(), 'Sign out');

  expect(await screen.findByText('You are signed out.')).toBeTruthy();
  expect(calls.find((call) => call.path === '/account/signOut')?.token).toBe('t1');
  expect(screen.queryByRole('button', { name: /My tune/ })).toBeNull();
  expect(storedMemory()).toMatchObject({ account: null });
});

test('changing the password keeps the new session', async () => {
  storeMemory({ account: SIGNED_IN, mine: [] });
  const calls = fakeServer({
    ...LIST,
    '/account/changePassword': { username: 'ana', token: 't2' },
  });
  await showPlanet();
  press(await openAccount(), 'Change password');
  const dialog = screen.getByRole('dialog', { name: 'Change password' });
  type(dialog, 'Current password', 'the old password');
  type(dialog, 'New password', PASSWORD);
  submit(dialog);

  expect(await screen.findByText('Password changed.')).toBeTruthy();
  expect(calls.find((call) => call.path === '/account/changePassword')?.body).toEqual({
    password: 'the old password',
    newPassword: PASSWORD,
  });
  expect(storedMemory()).toMatchObject({ account: { username: 'ana', token: 't2' } });
});

test('deleting the account asks for the password, and its projects leave My Projects and Explore', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const calls = fakeServer({ ...LIST, '/account/delete': { success: true } });
  await showPlanet();
  press(await openAccount(), 'Delete account');
  const dialog = screen.getByRole('dialog', { name: 'Delete account' });
  expect(within(dialog).getByText(/all its projects go from Planet for good/)).toBeTruthy();
  type(dialog, 'Password', PASSWORD);
  submit(dialog);

  expect(await screen.findByText('Your account is deleted.')).toBeTruthy();
  expect(storedMemory()).toMatchObject({ account: null, mine: [] });
  // Explore asks for its list again.
  await vi.waitFor(() => {
    expect(calls.at(-1)?.path).toContain('/allRepos');
  });
});

test('a maker with an account is a button that lists their projects, and there is a way back', async () => {
  const row = { ...ROW, maker: 'ana' };
  const list = { data: [row], meta: { page: 1, totalPages: 1 } };
  const calls = fakeServer({ ...LIST, '/allRepos': list, '/maker/ana': list });
  await showPlanet();

  fireEvent.click(await screen.findByRole('button', { name: 'Projects by ana' }));

  expect(await screen.findByRole('heading', { name: 'Projects by ana' })).toBeTruthy();
  expect(calls.at(-1)?.path).toBe('/maker/ana?page=1&limit=24');
  fireEvent.click(screen.getByRole('button', { name: "Show everyone's projects" }));
  await vi.waitFor(() => {
    expect(calls.at(-1)?.path).toContain('/allRepos');
  });
});

test('the maker of a project up close leads to their projects', async () => {
  const list = { data: [{ ...ROW, maker: 'ana' }], meta: { page: 1, totalPages: 1 } };
  fakeServer({ ...LIST, '/allRepos': list, '/maker/ana': list });
  await showPlanet();
  fireEvent.click(await screen.findByRole('button', { name: /Rain song/ }));

  press(screen.getByRole('dialog', { name: 'Rain song' }), 'Projects by ana');

  expect(await screen.findByRole('heading', { name: 'Projects by ana' })).toBeTruthy();
  expect(screen.queryByRole('dialog', { name: 'Rain song' })).toBeNull();
});

test('a project from before accounts names its maker with no button', async () => {
  fakeServer(LIST);
  await showPlanet();
  await screen.findByText('by Ana');

  expect(screen.queryByRole('button', { name: 'Projects by Ana' })).toBeNull();
});

async function sendTrackForm(): Promise<HTMLElement> {
  fireEvent.click(screen.getByRole('menuitem', { name: 'Track my project…' }));
  const form = screen.getByRole('dialog', { name: 'Track my project' });
  type(form, 'What is it?', 'A song for the bus');
  await within(form).findByText('Its blocks show in place of a picture.');
  press(form, 'Start tracking');
  return form;
}

test('cancelling the sign-in leaves the words typed in Track my project', async () => {
  fakeServer({});
  await showPlanet({ shown: 'menu' });
  await sendTrackForm();
  await screen.findByRole('dialog', { name: 'Sign in to Planet' });

  press(signInDialog(), 'Cancel');

  expect(screen.getByDisplayValue('A song for the bus')).toBeTruthy();
});

test('while a project is being tracked, the menu says so and can not track it again', async () => {
  storeMemory({ account: SIGNED_IN, mine: [] });
  fakeServer({});
  // An answer that never comes.
  vi.stubGlobal('fetch', () => new Promise(() => undefined));
  const { planet } = await showPlanet({ shown: 'menu' });
  press(await sendTrackForm(), 'Cancel');
  act(() => {
    planet.show('menu');
  });

  const menu = screen.getByRole('menu', { name: 'Planet' });
  expect(within(menu).getByText('Working…')).toBeTruthy();
  const track = within(menu).getByRole<HTMLButtonElement>('menuitem', {
    name: 'Track my project…',
  });
  expect(track.disabled).toBe(true);
});

test('a username Planet can not take is said by its box, not by the password', async () => {
  fakeServer({ ...LIST, '/account/signUp': { status: 400, json: { error: 'bad-username' } } });
  await showPlanet();
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  press(within(signInDialog()).getByRole('group'), 'Create account');
  type(signInDialog(), 'Username', 'a b');
  type(signInDialog(), 'Password', PASSWORD);
  submit(signInDialog());

  expect(await within(signInDialog()).findByText(/^Username: use 3 to 20 characters/)).toBeTruthy();
});
