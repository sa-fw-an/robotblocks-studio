// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DialogBox, useFocusReturn } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import { afterEach, expect, test } from 'vitest';

afterEach(cleanup);

const TITLE = 'Delete project?';
const WORDS = "This can't be undone.";
const PLAY = 'Play';
const STOP = 'Stop';
const NAME_LABEL = 'Name';
const SONG_TITLE = 'My song';
const REPORT_WORDS = 'We fixed 1 problem.';

function showDialog(isDestructive = false) {
  const pressed: string[] = [];
  render(
    <DialogBox
      role="alertdialog"
      title={TITLE}
      confirm={{ words: 'Delete', press: () => pressed.push('confirm') }}
      cancel={{ words: 'Cancel', press: () => pressed.push('cancel') }}
      isDestructive={isDestructive}
    >
      <p>{WORDS}</p>
    </DialogBox>,
  );
  return pressed;
}

test('a dialog box is named by its title and described by its words', () => {
  showDialog();

  expect(
    screen.getByRole('alertdialog', {
      name: 'Delete project?',
      description: "This can't be undone.",
    }),
  ).toBeTruthy();
});

test('a dialog box gives focus to its confirm button', () => {
  showDialog();

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete' }));
});

test('a dialog box opens with the words of its text box selected, so typing replaces them', () => {
  render(
    <DialogBox role="dialog" title={TITLE} confirm={{ words: 'Rename', press: () => undefined }}>
      <input aria-label={NAME_LABEL} defaultValue={SONG_TITLE} />
    </DialogBox>,
  );
  const box = screen.getByRole<HTMLInputElement>('textbox', { name: NAME_LABEL });

  expect(document.activeElement).toBe(box);
  expect([box.selectionStart, box.selectionEnd]).toEqual([0, SONG_TITLE.length]);
});

test('a destructive dialog box gives focus to Cancel', () => {
  showDialog(true);

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
});

test('Escape in a dialog box presses Cancel', () => {
  const pressed = showDialog();

  fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });

  expect(pressed).toEqual(['cancel']);
});

test('the confirm button presses confirm', () => {
  const pressed = showDialog();

  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

  expect(pressed).toEqual(['confirm']);
});

test('a dialog box with a second answer shows it between Cancel and confirm, and presses it', () => {
  const pressed: string[] = [];
  render(
    <DialogBox
      role="alertdialog"
      title={TITLE}
      confirm={{ words: 'Replace', press: () => pressed.push('confirm') }}
      cancel={{ words: 'Cancel', press: () => pressed.push('cancel') }}
      other={{ words: 'Merge', press: () => pressed.push('other') }}
    >
      <p>{WORDS}</p>
    </DialogBox>,
  );
  const buttons = screen.getAllByRole('button').map((button) => button.textContent);

  fireEvent.click(screen.getByRole('button', { name: 'Merge' }));

  expect(buttons).toEqual(['Cancel', 'Merge', 'Replace']);
  expect(pressed).toEqual(['other']);
});

test('Escape in a dialog box with one button presses it', () => {
  const pressed: string[] = [];
  render(
    <DialogBox
      role="alertdialog"
      title={TITLE}
      confirm={{ words: 'OK, close', press: () => pressed.push('confirm') }}
    >
      <p>{REPORT_WORDS}</p>
    </DialogBox>,
  );

  fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });

  expect(pressed).toEqual(['confirm']);
});

function Panel(): null {
  useFocusReturn();
  return null;
}

test('a panel closing behind an open dialog box leaves the focus in the dialog', () => {
  const opener = document.body.appendChild(document.createElement('button'));
  opener.focus();
  const pressed: string[] = [];
  const dialog = (
    <DialogBox
      role="alertdialog"
      title={TITLE}
      confirm={{ words: 'OK', press: () => pressed.push('ok') }}
    >
      <p>{WORDS}</p>
    </DialogBox>
  );
  const show = (isPanelShown: boolean) => (
    <>
      {isPanelShown && <Panel />}
      {dialog}
    </>
  );
  const { rerender } = render(show(true));

  rerender(show(false));

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'OK' }));
  opener.remove();
});

test('a dialog that took the place of another gives the focus back to what opened the first', () => {
  const opener = document.body.appendChild(document.createElement('button'));
  opener.focus();
  const show = (title: string) => (
    <DialogBox key={title} role="dialog" title={title} confirm={{ words: 'OK', press: () => {} }}>
      <p>{WORDS}</p>
    </DialogBox>
  );
  const { rerender } = render(show('Account'));

  rerender(show('Delete account'));
  rerender(<p>{WORDS}</p>);

  expect(document.activeElement).toBe(opener);
  opener.remove();
});

test('the close button beside the title does what Escape does', () => {
  const pressed: string[] = [];
  render(
    <DialogBox
      role="dialog"
      title={TITLE}
      closeWords="Close"
      confirm={{ words: 'OK', press: () => pressed.push('confirm') }}
    >
      <p>{WORDS}</p>
    </DialogBox>,
  );
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'OK' }));

  fireEvent.click(screen.getByRole('button', { name: 'Close' }));

  expect(pressed).toEqual(['confirm']);
});

function showDialogOver(page: ReactNode) {
  const pressed: string[] = [];
  const answer = { words: 'OK', press: () => pressed.push('confirm') };
  const dialog = (
    <DialogBox role="dialog" title={TITLE} confirm={answer}>
      <p>{WORDS}</p>
    </DialogBox>
  );
  const view = render(<>{page}</>);
  view.rerender(
    <>
      {page}
      {dialog}
    </>,
  );
  const close = () => {
    view.rerender(<>{page}</>);
  };
  return { pressed, close };
}

test('a dialog box blocks everything behind it but Stop, until it closes', () => {
  const { close } = showDialogOver(
    <div>
      <button type="button">{PLAY}</button>
      <button type="button" data-works-behind-dialog>
        {STOP}
      </button>
    </div>,
  );
  const isBlocked = (words: string) => screen.getByText(words).closest('[inert]') !== null;

  expect([isBlocked(PLAY), isBlocked(STOP), isBlocked('OK')]).toEqual([true, false, false]);
  close();
  expect(isBlocked(PLAY)).toBe(false);
});

test('Stop is blocked too once it is Play again behind the dialog box', async () => {
  showDialogOver(
    <button type="button" data-works-behind-dialog>
      {STOP}
    </button>,
  );
  const button = screen.getByText(STOP);

  button.removeAttribute('data-works-behind-dialog');

  await waitFor(() => {
    expect(button.closest('[inert]')).not.toBeNull();
  });
});

test.each(['on nothing', 'on Stop'])('Escape answers a dialog box with the focus %s', (place) => {
  const { pressed } = showDialogOver(
    <button type="button" data-works-behind-dialog>
      {STOP}
    </button>,
  );
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if (place === 'on Stop') screen.getByText(STOP).focus();

  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

  expect(pressed).toEqual(['confirm']);
});

test('what is drawn while a dialog box is open is blocked too', async () => {
  showDialogOver(null);
  const banner = document.createElement('div');

  document.body.append(banner);

  await waitFor(() => {
    expect(banner.inert).toBe(true);
  });
  banner.remove();
});

test('a dialog box still blocks the page after the one under it closed first', () => {
  const answer = { words: 'OK', press: () => undefined };
  const box = (title: string) => (
    <DialogBox key={title} role="dialog" title={title} confirm={answer}>
      {null}
    </DialogBox>
  );
  const page = <button type="button">{PLAY}</button>;
  const view = render([<p key="page">{page}</p>, box('First')]);
  view.rerender([<p key="page">{page}</p>, box('First'), box('Second')]);

  view.rerender([<p key="page">{page}</p>, box('Second')]);
  expect(screen.getByText(PLAY).closest('[inert]')).not.toBeNull();
  expect(screen.getByRole('dialog', { name: 'Second' }).closest('[inert]')).toBeNull();

  view.rerender([<p key="page">{page}</p>]);
  expect(screen.getByText(PLAY).closest('[inert]')).toBeNull();
});

test('with one dialog box over another, Back presses Cancel in the newest only', () => {
  const pressed: string[] = [];
  const box = (title: string) => (
    <DialogBox
      key={title}
      role="dialog"
      title={title}
      confirm={{ words: 'OK', press: () => undefined }}
      cancel={{ words: 'Cancel', press: () => pressed.push(title) }}
    >
      {null}
    </DialogBox>
  );
  const view = render([box('First')]);
  view.rerender([box('First'), box('Second')]);

  window.dispatchEvent(new PopStateEvent('popstate'));
  expect(pressed).toEqual(['Second']);

  view.rerender([box('First')]);
  window.dispatchEvent(new PopStateEvent('popstate'));
  expect(pressed).toEqual(['Second', 'First']);
});
