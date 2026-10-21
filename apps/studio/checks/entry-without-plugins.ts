import type { Plugin } from 'vite';

/** What the check needs to know about one built code file. */
export type BuiltChunk = {
  fileName: string;
  isEntry: boolean;
  imports: readonly string[];
  moduleIds: readonly string[];
};

// A plugin's plugin.ts is small plain data that belongs in the entry; its other files never do (10 §3.2, §3.3).
const PLUGIN_CODE = /\/plugins\/[^/]+\/(?!plugin\.ts$)/;

function loadedAtStart(chunks: readonly BuiltChunk[]): BuiltChunk[] {
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const waiting = chunks.filter((chunk) => chunk.isEntry);
  const reached = new Set<BuiltChunk>();
  for (let chunk = waiting.pop(); chunk !== undefined; chunk = waiting.pop()) {
    if (reached.has(chunk)) continue;
    reached.add(chunk);
    for (const name of chunk.imports) {
      const imported = byName.get(name);
      if (imported !== undefined) waiting.push(imported);
    }
  }
  return [...reached];
}

/** Every plugin module that the entry files, or files they import at start, carry. */
export function findPluginCodeInEntry(chunks: readonly BuiltChunk[]): string[] {
  return loadedAtStart(chunks).flatMap((chunk) =>
    chunk.moduleIds.filter((id) => PLUGIN_CODE.test(id)),
  );
}

/** Fails the build when plugin code ends up in the entry, so a plugin only loads when it is turned on (10 §3.3). */
export function entryWithoutPlugins(): Plugin {
  return {
    name: 'entry-without-plugins',
    apply: 'build',
    generateBundle(_options, bundle) {
      const chunks = Object.values(bundle).flatMap((output) =>
        output.type === 'chunk' ? [output] : [],
      );
      const found = findPluginCodeInEntry(chunks);
      if (found.length > 0) this.error(`Plugin code is in the entry file: ${found.join(', ')}`);
    },
  };
}
