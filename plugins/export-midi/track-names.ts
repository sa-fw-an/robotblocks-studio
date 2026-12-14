import { isPlainObject } from '@rbs/plugin-api';
import type { SentMessage } from '@rbs/plugin-api';
import { variableLength } from './midi-file';
import type { MidiEvent } from './midi-file';

const TRACK_NAME = [0xff, 0x03];

/** Each thread's name from its Start block, by thread id as text, like `1`. Ids count up from 1 in the order threads start. */
export function threadNamesIn(messages: readonly SentMessage[]): Map<string, string> {
  const names = new Map<string, string>();
  for (const message of messages) {
    if (message.name !== 'run.threadStarted') continue;
    // The engine sends this message, so its field is checked before it is used.
    const name = isPlainObject(message.data) ? message.data.name : undefined;
    names.set(String(names.size + 1), typeof name === 'string' ? name : '');
  }
  return names;
}

/** The track name event at the start of a track, in UTF-8; none for a thread with no name. */
export function trackNameEvents(name: string): MidiEvent[] {
  if (name === '') return [];
  const text = [...new TextEncoder().encode(name)];
  return [{ tick: 0, bytes: [...TRACK_NAME, ...variableLength(text.length), ...text] }];
}
