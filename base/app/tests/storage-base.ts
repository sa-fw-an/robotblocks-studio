import { listReplaceKeepers } from '@rbs/kernel';
import { connectProgram } from '../src/index';
import { startProjectStorage } from '../src/storage/index';
import { makeMemoryDatabase } from './memory-database';
import type { MemoryDatabase } from './memory-database';
import { makeProgram, startSea } from './test-base';

let channelCount = 0;

/** Starts a sea program with storage in memory. Each call gets its own tab channel. */
export async function startStorage(database: MemoryDatabase = makeMemoryDatabase()) {
  const kernel = await startSea();
  const program = makeProgram(kernel);
  const source = connectProgram(program, kernel.messages);
  const openElsewhere: string[] = [];
  channelCount += 1;
  const storage = startProjectStorage({
    database,
    program,
    source,
    channelName: `test-${channelCount}`,
    appVersion: '0.1.0',
    onOpenElsewhere: (projectId) => openElsewhere.push(projectId),
    messages: kernel.messages,
    replaceKeepers: () => listReplaceKeepers(kernel.registry),
  });
  return { kernel, database, program, source, storage, openElsewhere };
}
