import { expect, test } from 'vitest';
import { exportOrNothing, exportWith, startExportBase } from './export-base';

test('the code is saved as a .js file named after the project, as the Code tool writes it', async () => {
  const { base } = await startExportBase('silent.json', ['code']);

  const file = await exportWith(base, 'code.js');

  expect(file.fileName).toBe('Silent.js');
  expect(file.type).toBe('text/javascript');
  expect(new TextDecoder().decode(file.bytes)).toBe(
    "async function stack1(mouse) {\n  await mouse.start('Quiet', async () => {\n  });\n}\n",
  );
});

test('a project with no blocks makes no .js file and says why, once', async () => {
  const { base } = await startExportBase('no-blocks.json', ['code']);

  expect(await exportOrNothing(base, 'code.js')).toBeUndefined();

  expect(base.notified).toEqual(['code.nothingToSave']);
});
