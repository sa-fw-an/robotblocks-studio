import { useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../../sound/services';
import type { LiveNote, LiveScore } from '../live-score';
import { findScoreKeeper } from '../score-keeper';
import { playNoteNow, playNotesInTime } from '../score-playback';

// A note plays only after the pointer rests on it this long, so sweeping the mouse doesn't spray sounds.
const HOVER_MILLISECONDS = 250;
// Every note that can play carries the run time it started at.
const PLAYABLE = '[data-start]';
const BAR_NUMBER = '[data-bar]';

function threadNotes(score: LiveScore, element: Element): LiveNote[] {
  const row = element.closest('[data-thread]');
  const id = Number(row?.getAttribute('data-thread'));
  return score.threads.find((thread) => thread.id === id)?.notes ?? [];
}

function closestTo(target: EventTarget, selector: string): Element | null {
  return target instanceof Element ? target.closest(selector) : null;
}

// While a run plays, previews stay silent; without the `sound` plugin, nothing plays (11 §6.4).
function findSound(api: PluginApi): SoundService | undefined {
  if (api.engine.status() !== 'stopped') return undefined;
  return api.services.find<SoundService>('sound');
}

// A note on a drum staff or the percussion line plays its drums; on the pitch staff or piano roll, its pitches.
function playNote(api: PluginApi, score: LiveScore, element: Element): void {
  const sound = findSound(api);
  const start = Number(element.getAttribute('data-start'));
  // A tied head starts inside its note, so the note is the one sounding at its start.
  const note = threadNotes(score, element).find(
    (found) => found.start <= start && start < found.start + found.length,
  );
  if (sound === undefined || note === undefined) return;
  const staff = element.closest('[data-staff]')?.getAttribute('data-staff');
  const isDrum = staff === 'drum' || staff === 'line';
  playNoteNow(sound, note, isDrum ? 'drums' : 'pitches');
}

function playBar(api: PluginApi, score: LiveScore, number: Element): void {
  const bar = Number(number.getAttribute('data-bar'));
  const sound = findSound(api);
  const notes = threadNotes(score, number).filter((note) => note.bar === bar);
  if (sound !== undefined) playNotesInTime(sound, api.time, notes);
}

/** The score plays back: a note pointed at for a moment or played with P, and a bar replayed from its number (11 §6.4). */
export function useScorePlayback(api: PluginApi) {
  const { score } = findScoreKeeper(api);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stopHover = () => {
    clearTimeout(hoverTimer.current);
  };
  useEffect(() => stopHover, []);
  const onPointerOver = (event: PointerEvent) => {
    stopHover();
    const playable = closestTo(event.target, PLAYABLE);
    if (playable === null) return;
    // A page timer is fine here: it is a preview in the tool, not program timing (13 §5).
    hoverTimer.current = setTimeout(() => {
      playNote(api, score, playable);
    }, HOVER_MILLISECONDS);
  };
  // Each gives whether it used the key or the click.
  const playKey = (event: KeyboardEvent): boolean => {
    const playable = closestTo(event.target, PLAYABLE);
    if (event.key.toLowerCase() !== 'p' || playable === null) return false;
    playNote(api, score, playable);
    return true;
  };
  const playBarAt = (target: EventTarget): boolean => {
    const number = closestTo(target, BAR_NUMBER);
    if (number !== null) playBar(api, score, number);
    return number !== null;
  };
  return { pointer: { onPointerOver, onPointerOut: stopHover }, playKey, playBarAt };
}
