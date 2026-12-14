import { expect, test } from 'vitest';
import info from '../plugin';
import type { ImportSongService } from '../services';
import { quarterNotes, startImport } from './show-import';

test('addSong adds every part of a song as Start stacks, in one edit step', async () => {
  const { record, kernel } = await startImport({});
  const service = kernel.apiFor(info.name).services.get<ImportSongService>('import-song');

  service.addSong({ changes: [], parts: [quarterNotes('Tune', 2), quarterNotes('Bass', 1)] });

  expect(record.applied).toHaveLength(1);
  expect(record.added).toHaveLength(1);
  expect(record.added[0]).toHaveLength(2);
});
