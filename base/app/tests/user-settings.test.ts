import { expect, test } from 'vitest';
import { keepUserSettings } from '../src/window/user-settings';
import { makeFakeStorage } from './window-fakes';

test('the settings read at the start are kept', async () => {
  const { storage } = makeFakeStorage({ 'app.theme': 'dark' });

  const settings = keepUserSettings(storage, await storage.readUserSettings());

  expect(settings.read()).toEqual({ 'app.theme': 'dark' });
});

test('a change shows at once, tells listeners and is written to storage', async () => {
  const { storage, written } = makeFakeStorage();
  const settings = keepUserSettings(storage, {});
  let heard = 0;
  settings.subscribe(() => heard++);

  await settings.change('app.theme', 'dark');

  expect(settings.read()['app.theme']).toBe('dark');
  expect(heard).toBe(1);
  expect(written).toEqual([['app.theme', 'dark']]);
});

test('a listener that stopped listening hears nothing', async () => {
  const { storage } = makeFakeStorage();
  const settings = keepUserSettings(storage, {});
  let heard = 0;
  const stopListening = settings.subscribe(() => heard++);

  stopListening();
  await settings.change('app.theme', 'dark');

  expect(heard).toBe(0);
});
