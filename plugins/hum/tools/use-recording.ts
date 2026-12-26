import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundSingingService } from '../../sound/services';
import { NOT_RECORDING, makeRecorder } from './recorder';
import type { RecordingListener, RecordingView } from './recorder';

/** Records a voice until Stop, or until something ends it. A closed tool or another project throws the recording away. */
export function useRecording(api: PluginApi, listener: Omit<RecordingListener, 'show'>) {
  const [view, setView] = useState<RecordingView>(NOT_RECORDING);
  // The recorder lives as long as the tool, so it calls the listener of the newest drawing.
  const newest = useRef(listener);
  newest.current = listener;
  const [recorder] = useState(() =>
    makeRecorder(api.services.get<SoundSingingService>('sound.singing'), {
      show: setView,
      finished: (moments, end) => {
        newest.current.finished(moments, end);
      },
      failed: (problem) => {
        newest.current.failed(problem);
      },
    }),
  );
  useEffect(() => {
    const endWhenHidden = () => {
      // A hidden page hears only parts of the tune.
      if (document.visibilityState === 'hidden') recorder.end('left');
    };
    const stopStarted = api.messages.on('run.started', () => {
      // The microphone would hear the program.
      recorder.end('play');
    });
    const stopOpened = api.messages.on('program.opened', recorder.throwAway);
    document.addEventListener('visibilitychange', endWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', endWhenHidden);
      stopStarted();
      stopOpened();
      recorder.throwAway();
    };
  }, [api, recorder]);
  return {
    ...view,
    start: recorder.start,
    stop: () => {
      recorder.end('stop');
    },
  };
}
