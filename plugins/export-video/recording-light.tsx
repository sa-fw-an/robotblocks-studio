import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { IconButton } from '@rbs/plugin-api';
import type { PieceProps } from '@rbs/plugin-api';
import { findRecording, listenToRecording, toggleRecording } from './recording-state';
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

/** The Record piece's view: while recording, a red light, the time so far and Stop, where the Record button was. */
export function RecordingLight({ api }: PieceProps): ReactNode {
  const state = findRecording(api);
  const phase = useSyncExternalStore(
    (listener) => listenToRecording(state, listener),
    () => state.phase,
  );
  if (phase !== 'recording') return null;
  const words = api.text.find('record.recording');
  return (
    <span className="export-video-recording" role="group" aria-label={words}>
      <span className="export-video-light" aria-hidden="true" />
      <span className="export-video-words">{words}</span>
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
