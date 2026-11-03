import { useState } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { addParts, readParts } from '../import-parts';
import type { SongPart } from '../import-parts';

/** MIDI Import's parts and message, and everything its buttons can do. */
export function useImport({ api, toolWindow }: ToolProps) {
  const [parts, setParts] = useState<SongPart[]>([]);
  const [message, setMessage] = useState('noFile');
  const say = (key: string) => {
    setMessage(key);
    api.announce(key);
  };

  const showFile = async (file: File) => {
    const bytes = await file.arrayBuffer().catch(() => undefined);
    const read =
      bytes === undefined ? { problem: 'notReadable' } : readParts(api, new Uint8Array(bytes));
    if ('problem' in read) {
      setParts([]);
      toolWindow.setUnsavedWork(false);
      say(read.problem);
      return;
    }
    setParts(read.parts);
    toolWindow.setUnsavedWork(true);
    say('fileRead');
  };

  return {
    parts,
    message,
    showFile,
    toggle: (index: number) => {
      setParts(
        parts.map((part, at) => (at === index ? { ...part, isChosen: !part.isChosen } : part)),
      );
    },
    add: () => {
      addParts(api, parts);
      setParts([]);
      toolWindow.setUnsavedWork(false);
      say('added');
    },
  };
}

/** Everything MIDI Import's parts can read and do. */
export type Importer = ReturnType<typeof useImport>;
