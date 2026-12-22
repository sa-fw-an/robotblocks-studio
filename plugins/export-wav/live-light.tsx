import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { IconButton } from '@rbs/plugin-api';
import type { PieceProps } from '@rbs/plugin-api';
import { followPhase, readPhase, stopRecording } from './live-recording';
import './live-light.css';

/** In the toolbar only while the sound is recorded: a red light, the words, and Stop. */
export function LiveLight({ api }: PieceProps): ReactNode {
  const phase = useSyncExternalStore(
    (listener) => followPhase(api, listener),
    () => readPhase(api),
  );
  if (phase !== 'recording') return null;
  const words = api.text.find('live.recording');
  return (
    <span className="export-wav-live" role="group" aria-label={words}>
      <span className="export-wav-words">{words}</span>
      <IconButton
        icon="stop"
        label={api.text.find('live.stop')}
        onClick={() => {
          stopRecording(api);
        }}
      />
    </span>
  );
}
