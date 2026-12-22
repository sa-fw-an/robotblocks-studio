import { definePlugin } from '@rbs/plugin-api';
import { makeVideo } from './make-video';
import { recordWhatSetting } from './record-setting';
import { RecordingControls, RecordingStatus } from './recording-light';
import {
  startRecordingState,
  stopRecording,
  toggleRecording,
  watchRecordButton,
} from './recording-state';

// First in the stage window's header, beside what it films, before the stage's own buttons (100).
const RECORD_ORDER = 50;
// In the status bar, just after the run's own words.
const STATUS_ORDER = 200;

export default definePlugin({
  exporters: [
    {
      name: 'mp4',
      label: 'export-video.label',
      extension: 'mp4',
      mimeType: 'video/mp4',
      // One render gives every stage and sound booking; the video is made from them faster than real time.
      run: (_project, ctx) => makeVideo(ctx),
    },
  ],
  pieces: [
    {
      name: 'record',
      space: 'stage.buttons',
      order: RECORD_ORDER,
      label: 'export-video.record.label',
      icon: 'record',
      view: RecordingControls,
      act: toggleRecording,
      watchButton: watchRecordButton,
    },
    {
      name: 'recording',
      space: 'status.bar',
      order: STATUS_ORDER,
      label: 'export-video.record.recording',
      view: RecordingStatus,
    },
  ],
  settings: [recordWhatSetting],
  start(api) {
    startRecordingState(api);
  },
  stop(api) {
    stopRecording(api);
  },
});
