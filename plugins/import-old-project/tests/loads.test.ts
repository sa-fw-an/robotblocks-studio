import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import { findEnglish } from './old-files';

// The base finds a plugin's words by its full key, like `import-old-project.skippedOne`.
function findFullKey(fullKey: string): string {
  return findEnglish(fullKey.slice(`${info.name}.`.length));
}

function startWithOnlyItsNeeds() {
  return startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }],
    chosen: [info.name],
    base: { ...makeBaseStandIns(), findText: findFullKey },
    reportError: (error) => {
      throw error;
    },
  });
}

test('the plugin loads and starts with only its needs', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});

test("the plugin's file opener gives the open report its own lines", async () => {
  const kernel = await startWithOnlyItsNeeds();
  const [opener] = kernel.registry.fileOpeners.get(info.name) ?? [];
  const blocks = [[0, ['openpalette', {}], 0, 0, [null, null]]];
  const bytes = new TextEncoder().encode(JSON.stringify(blocks));

  const opened = await opener?.open({ name: 'palette.tb', bytes });

  expect(opener?.extensions).toEqual(['.tb', '.html']);
  const lines = opened?.kind === 'project' ? opened.reportLines : undefined;
  expect(lines).toEqual([findEnglish('skippedOne').replace('{names}', 'openpalette')]);
});

test("a damaged file gives one of the plugin's own text keys, as the app looks them up", async () => {
  const kernel = await startWithOnlyItsNeeds();
  const [opener] = kernel.registry.fileOpeners.get(info.name) ?? [];
  const bytes = new TextEncoder().encode('[[0, ["start"');

  const opened = await opener?.open({ name: 'broken.tb', bytes });

  // The app finds a problem's words as `<plugin>.<key>` (05 §11.3).
  const key = opened?.kind === 'problem' ? opened.key : '';
  expect(findFullKey(`${info.name}.${key}`)).toBe(findEnglish('damaged'));
});
