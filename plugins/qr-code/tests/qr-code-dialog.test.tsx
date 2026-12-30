// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns } from '@rbs/kernel';
import { afterEach, expect, test } from 'vitest';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import { startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';
import { QrCodePiece } from '../qr-code-dialog';
import type { QrCodeService } from '../services';
import english from '../text/en.json' with { type: 'json' };

afterEach(cleanup);

async function showCode(link: string): Promise<void> {
  const kernel = await startWithBase(
    [{ info, load: () => Promise.resolve(contents) }],
    [info.name],
    { ...makeBaseStandIns(), findText: makeFindWords({ 'qr-code': english }) },
  );
  const api = kernel.apiFor('qr-code');
  render(<QrCodePiece api={api} />);
  expect(screen.queryByRole('dialog')).toBeNull();
  act(() => {
    api.services.get<QrCodeService>('qr-code').show({ link, title: 'Rain song' });
  });
}

test('the service opens a dialog with the code and its link, and Close takes it away', async () => {
  await showCode('https://app.example/?id=rain-song');

  expect(
    screen.getByRole('img', { name: 'QR code of https://app.example/?id=rain-song' }),
  ).toBeDefined();
  expect(screen.getByRole('dialog').textContent).toMatch('Rain song');
  expect(screen.getByText('https://app.example/?id=rain-song')).toBeDefined();
  expect(screen.queryByText(/only on this computer/)).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a link to this computer still gets a code, and says no other device can use it', async () => {
  await showCode('http://localhost:5173/?id=rain-song');

  expect(screen.getByRole('img')).toBeDefined();
  expect(screen.getByText(/only on this computer/)).toBeDefined();
});

test('a link too long for a code says so, with nothing to save', async () => {
  await showCode(`https://app.example/?id=${'a'.repeat(2400)}`);

  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByText(/too long for a QR code/)).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Save as PNG' })).toBeNull();
});
