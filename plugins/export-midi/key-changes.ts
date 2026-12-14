import { isPlainObject } from '@rbs/plugin-api';
import type { Project, SentMessage } from '@rbs/plugin-api';
import type { ScoreService } from '../score/services';

/** A key signature at a time in the run: `fifths` counts sharps (more than 0) or flats (less than 0). */
export type KeyChange = { seconds: number; fifths: number; isMinor: boolean };

// MIDI knows only major and minor keys; any other mode keeps the signature and is called major.
function isMinorMode(mode: string): boolean {
  return mode.includes('minor') || mode === 'aeolian';
}

function keyChange(seconds: number, tonic: string, mode: string, score: ScoreService): KeyChange {
  const key = score.keySignature(tonic, mode);
  return { seconds, fifths: key.fifths, isMinor: isMinorMode(key.mode) };
}

// The project's key setting, only when it has one: a MIDI file without a key is in C major.
function startKey(project: Project, score: ScoreService): KeyChange[] {
  const music = project.settings['music'] ?? {};
  const tonic = music['key'];
  const mode = music['mode'];
  if (typeof tonic !== 'string') return [];
  return [keyChange(0, tonic, typeof mode === 'string' ? mode : 'major', score)];
}

/** The project's start key, then every `music.keyChanged` message of a render, in run-time order. */
export function keyChangesIn(
  project: Project,
  messages: readonly SentMessage[],
  score: ScoreService,
): KeyChange[] {
  const changes = messages.flatMap((message) => {
    // Messages come from the music plugin, so each field is checked before it is used.
    if (message.name !== 'music.keyChanged' || !isPlainObject(message.data)) return [];
    const { key, mode } = message.data;
    if (typeof key !== 'string' || typeof mode !== 'string') return [];
    return [keyChange(message.runTime ?? 0, key, mode, score)];
  });
  return [...startKey(project, score), ...changes];
}
