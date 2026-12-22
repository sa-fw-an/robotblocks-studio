import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseFromDropdown, dropdown, languageName } from './dropdown-page';
import { waitForStoredSettings } from './stored-settings-page';

/** Opens Settings with its gear, at General, and gives back Settings. */
export async function openSettings(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  return page.getByRole('dialog', { name: 'Settings' });
}

/** Shows a section of the open Settings: from the list, or on a phone held upright from the dropdown. */
export async function chooseSettingsSection(settings: Locator, section: string): Promise<void> {
  await expect(settings).toBeVisible();
  if (await dropdown(settings, 'Settings').isVisible()) {
    await chooseFromDropdown(settings, 'Settings', section);
    return;
  }
  await settings.getByRole('button', { name: section, exact: true }).click();
}

/** Opens Settings at one of its sections, like General, and gives back Settings. */
export async function openSettingsSection(page: Page, section: string): Promise<Locator> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await chooseSettingsSection(settings, section);
  await expect(settings.getByRole('heading', { name: section, level: 3 })).toBeVisible();
  return settings;
}

/** Opens Settings at its Blocks and tools page, with What you make and every plugin's switch, and gives back Settings. */
export async function openPluginsPage(page: Page): Promise<Locator> {
  return openSettingsSection(page, 'Blocks and tools');
}

/** Answers Turn on to "Turn on plugins?", which opening a project asks, and waits until the question has left the
 * page: it fades out while the plugins load, and a press before then can land on the old window. */
export async function acceptTurnOnPlugins(page: Page): Promise<void> {
  const question = page.getByRole('alertdialog', { name: 'Turn on plugins?' });
  await question.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.locator('[role="alertdialog"]')).toHaveCount(0);
}

/** Turns plugins on in Settings › Blocks and tools, saying Yes when one needs another. One already on stays on. */
export async function turnOnPlugins(page: Page, titles: readonly string[]): Promise<void> {
  const screen = await openPluginsPage(page);
  for (const title of titles) {
    const pluginSwitch = screen.getByRole('switch', { name: title, exact: true });
    if (await pluginSwitch.isChecked()) continue;
    await pluginSwitch.click();
    const question = page.getByRole('alertdialog');
    if ((await question.count()) > 0)
      await question.getByRole('button', { name: 'Turn on' }).click();
    await expect(pluginSwitch).toBeChecked();
  }
  await page.keyboard.press('Escape');
  await expect(screen).toHaveCount(0);
}

/** An address where no server answers, for tests that need the plugins a server address shows. */
export const SILENT_SERVER = 'http://127.0.0.1:9';

/** Types the server address in Settings › Online, as a user would, closes Settings, and waits until it is stored. */
export async function setServerAddress(page: Page, address: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await chooseSettingsSection(settings, 'Online');
  const box = settings.getByRole('textbox', { name: 'Server address' });
  // Turning a plugin on just before rebuilds the app, which can swap the box while it is being filled.
  await expect(async () => {
    await box.fill(address);
    await expect(box).toHaveValue(address, { timeout: 500 });
  }).toPass();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await waitForStoredSettings(page);
}

/** Chooses a language in Settings, as a user would. The new words show once their file has arrived. */
export async function chooseLanguage(page: Page, language: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await chooseSettingsSection(settings, 'General');
  await chooseFromDropdown(settings, 'Language', languageName(language));
  await expect(page.locator('html')).toHaveAttribute('lang', language);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** Picks a theme in Settings › Look and size, like "Dark", and closes Settings. */
export async function chooseTheme(page: Page, theme: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await chooseSettingsSection(settings, 'Look and size');
  // The new theme comes in with a reveal, so the choice is ticked a frame after the click.
  const choice = settings.getByRole('radio', { name: theme, exact: true });
  await choice.click({ force: true });
  await expect(choice).toBeChecked();
  await page.keyboard.press('Escape');
}
