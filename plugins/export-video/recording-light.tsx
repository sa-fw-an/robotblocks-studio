import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { IconButton } from '@rbs/plugin-api';
import type { PieceProps } from '@rbs/plugin-api';
import { findRecording, listenToRecording, toggleRecording } from './recording-state';
import type { RecordingState } from './recording-state';
import './recording-light.css';

const SECONDS_PER_MINUTE = 60;
const MILLISECONDS_PER_SECOND = 1000;

/** A recording's length as minutes and seconds, like `1:05`. */
export function clockText(seconds: number): string {
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  const rest = Math.floor(seconds % SECONDS_PER_MINUTE);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

// The whole seconds since `startedAt`, counted again once a second.
function useSecondsSince(startedAt: number): number {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(performance.now());
    }, MILLISECONDS_PER_SECOND);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return Math.max(0, (now - startedAt) / MILLISECONDS_PER_SECOND);
}

function RecordingTime({ startedAt }: { startedAt: number }): ReactNode {
  const seconds = useSecondsSince(startedAt);
  return <span className="export-video-time">{clockText(seconds)}</span>;
}

// Whether a recording runs now, followed as it changes.
function useIsRecording(state: RecordingState): boolean {
  const phase = useSyncExternalStore(
    (listener) => listenToRecording(state, listener),
    () => state.phase,
  );
  return phase === 'recording';
}

/** The Record piece's view in the stage window's header: while recording, a red light, the time so far and Stop, where the Record button was. */
export function RecordingControls({ api }: PieceProps): ReactNode {
  const state = findRecording(api);
  if (!useIsRecording(state)) return null;
  return (
    <span
      className="export-video-recording"
      role="group"
      aria-label={api.text.find('record.recording')}
    >
      <span className="export-video-light" aria-hidden="true" />
      <RecordingTime startedAt={state.startedAt} />
      <IconButton
        icon="stop"
        label={api.text.find('record.stop')}
        onClick={() => {
          toggleRecording(api);
        }}
      />
    </span>
  );
}

/** The status bar's red light and "Recording", so a recording shows even while the stage window is minimized. */
export function RecordingStatus({ api }: PieceProps): ReactNode {
  if (!useIsRecording(findRecording(api))) return null;
  return (
    <span className="export-video-status">
      <span className="export-video-light" aria-hidden="true" />
      {api.text.find('record.recording')}
    </span>
  );
}
