import { expect, test } from 'vitest';
import { startWithOnlyItsNeeds } from './start-lilypond';

test('the plugin loads with only its needs and adds its exporter to the Export list', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.turnedOff).toEqual([]);
  expect(kernel.registry.exporters.get('export-lilypond.lilypond')?.extension).toBe('ly');
});

test('the plugin adds its title, file name, header, MIDI and tablature settings', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect([...kernel.registry.settings.keys()]).toEqual([
    'export-lilypond.title',
    'export-lilypond.fileName',
    'export-lilypond.author',
    'export-lilypond.dedication',
    'export-lilypond.copyright',
    'export-lilypond.tagline',
    'export-lilypond.includesMidi',
    'export-lilypond.includesTablature',
  ]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
