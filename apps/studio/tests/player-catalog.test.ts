import { expect, test } from 'vitest';
import { playerCatalog } from '../src/player/player-catalog';

const names = playerCatalog.map((entry) => entry.info.name);

test('the play-only page leaves every exporter out, so no exporter library lands in an exported page', () => {
  expect(names.filter((name) => name.startsWith('export-'))).toEqual([]);
});

test('the play-only page still has the plugins that play and draw', () => {
  expect(names).toEqual(expect.arrayContaining(['sound', 'music', 'stage', 'turtle', 'score']));
});
