import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { chooseFromDropdown, languageName } from './dropdown-page';

// The words a page shows in English and in Spanish, so one helper serves the teacher and the student.
const ENGLISH = {
  settings: 'Settings',
  look: 'Look and size',
  general: 'General',
  plugins: 'Blocks and tools',
  blockSize: 'Block size',
  large: 'Large',
  drums: 'Drums',
};
const SPANISH = {
  settings: 'Ajustes',
  look: 'Aspecto y tamaño',
  general: 'General',
  plugins: 'Bloques y herramientas',
  blockSize: 'Tamaño de los bloques',
  large: 'Grande',
  drums: 'Tambores',
};
type Words = typeof ENGLISH;

async function closeDialogs(page: Page): Promise<void> {
  const dialogs = page.getByRole('dialog');
  while ((await dialogs.count()) > 0) {
    // Safari doesn't focus a clicked radio, so the top dialog gets focus first, for its Escape.
    await dialogs.last().getByRole('button').first().focus();
    await page.keyboard.press('Escape');
  }
}

async function openSettingsSection(page: Page, words: Words, section: string): Promise<Locator> {
  await page.getByRole('button', { name: words.settings, exact: true }).click();
  const settings = page.getByRole('dialog', { name: words.settings });
  await settings.getByRole('button', { name: section, exact: true }).click();
  return settings;
}

function blockSizeChoice(settings: Locator, words: Words): Locator {
  return settings
    .getByRole('group', { name: words.blockSize })
    .getByRole('radio', { name: words.large, exact: true });
}

// The teacher on Music: Drums off, bigger blocks, then Settings › Blocks and tools › Save as preset….
async function saveMyClass(page: Page): Promise<string> {
  await openApp(page);
  const screen = await openSettingsSection(page, ENGLISH, ENGLISH.plugins);
  await screen.getByRole('switch', { name: ENGLISH.drums }).click();
  // Rhythm maker needs Drums, so the app asks first.
  await page.getByRole('alertdialog').getByRole('button', { name: 'Turn off' }).click();
  await expect(screen.getByRole('switch', { name: ENGLISH.drums })).not.toBeChecked();
  await closeDialogs(page);
  const look = await openSettingsSection(page, ENGLISH, ENGLISH.look);
  await blockSizeChoice(look, ENGLISH).check();
  await closeDialogs(page);

  const plugins = await openSettingsSection(page, ENGLISH, ENGLISH.plugins);
  await plugins.getByRole('button', { name: 'Save as preset…' }).click();
  const form = page.getByRole('dialog', { name: 'Save as preset' });
  await form.getByLabel('Preset name').fill('My Class');
  const downloading = page.waitForEvent('download');
  await form.getByRole('button', { name: 'Save preset' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('My Class.json');
  return download.path();
}

// The student set Spanish and the Dark theme before the teacher's file arrived.
async function startStudent(page: Page): Promise<void> {
  await openApp(page);
  const look = await openSettingsSection(page, ENGLISH, ENGLISH.look);
  // The theme swaps inside its circle reveal, a moment after the click.
  const dark = look.getByRole('radio', { name: 'Dark', exact: true });
  await dark.click();
  await expect(dark).toBeChecked();
  await look.getByRole('button', { name: ENGLISH.general, exact: true }).click();
  await chooseFromDropdown(look, 'Language', languageName('es'));
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await closeDialogs(page);
}

async function openPresetFile(page: Page, filePath: string): Promise<void> {
  const plugins = await openSettingsSection(page, SPANISH, SPANISH.plugins);
  await plugins.getByRole('button', { name: 'Abrir perfil…' }).click();
  await page.getByLabel('Archivo de perfil').setInputFiles(filePath);
  await page.getByRole('button', { name: 'Cambiar', exact: true }).click();
  await closeDialogs(page);
}

test('"a custom preset round-trips through a file": a teacher saves My Class, a student opens it in Spanish and dark mode', async ({
  page,
  browser,
}) => {
  const filePath = await saveMyClass(page);
  const student = await (await browser.newContext()).newPage();
  await startStudent(student);

  await openPresetFile(student, filePath);

  const screen = await openSettingsSection(student, SPANISH, SPANISH.plugins);
  await expect(screen.getByRole('radio', { name: /My Class/ })).toBeChecked();
  await expect(screen.getByRole('switch', { name: SPANISH.drums })).not.toBeChecked();
  await closeDialogs(student);
  const look = await openSettingsSection(student, SPANISH, SPANISH.look);
  await expect(blockSizeChoice(look, SPANISH)).toBeChecked();
  await expect(look.getByRole('radio', { name: 'Oscuro', exact: true })).toBeChecked();
  await expect(student.locator('html')).toHaveAttribute('lang', 'es');
});
