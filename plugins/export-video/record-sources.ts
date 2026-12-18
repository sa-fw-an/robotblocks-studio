import type { PluginApi } from '@rbs/plugin-api';
import type { SoundOutputService } from '../sound/services';
import type { StagePictureService } from '../stage/services';
import { FRAMES_PER_SECOND } from './frame-times';
import { VIDEO_HEIGHT, VIDEO_WIDTH } from './make-video';
import { recordWhatSetting } from './record-setting';

/** What a recording films: a stream of pictures, and sound if it has any, and how to let go of it. */
export type RecordSource = { stream: MediaStream; stop: () => void };

function stopTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop();
}

// Phones and tablets cannot film the window.
function canRecordWindow(): boolean {
  return 'mediaDevices' in navigator && 'getDisplayMedia' in navigator.mediaDevices;
}

// The browser asks which tab, window or screen to share, with this tab offered first, and its sound.
async function openWindow(): Promise<RecordSource> {
  const options: DisplayMediaStreamOptions & { preferCurrentTab: boolean } = {
    video: true,
    audio: true,
    preferCurrentTab: true,
  };
  const stream = await navigator.mediaDevices.getDisplayMedia(options);
  return {
    stream,
    stop: () => {
      stopTracks(stream);
    },
  };
}

// The stage is painted onto a canvas of our own each screen frame, as it shows on screen, and the canvas is filmed.
function openStage(api: PluginApi): RecordSource {
  const canvas = document.createElement('canvas');
  canvas.width = VIDEO_WIDTH;
  canvas.height = VIDEO_HEIGHT;
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser cannot draw on a canvas');
  const picture = api.services.get<StagePictureService>('stage.picture');
  let isFilming = true;
  let isPainting = false;
  const paintFrame = () => {
    if (!isFilming) return;
    // A big drawing can take longer than a screen frame to paint; then the frame is skipped, not piled up.
    if (!isPainting) {
      isPainting = true;
      void picture.paintNow({ context, width: VIDEO_WIDTH, height: VIDEO_HEIGHT }).finally(() => {
        isPainting = false;
      });
    }
    requestAnimationFrame(paintFrame);
  };
  paintFrame();
  const stream = canvas.captureStream(FRAMES_PER_SECOND);
  // The run's sound joins the pictures while the sound plugin is on; without it the video is silent.
  const sound = api.services.find<SoundOutputService>('sound.output')?.captureStream();
  for (const track of sound?.stream.getAudioTracks() ?? []) stream.addTrack(track);
  const stop = () => {
    isFilming = false;
    sound?.release();
    stopTracks(stream);
  };
  return { stream, stop };
}

/** Opens what the "What Record films" setting asks for. Without window filming, as on a phone, it films the stage. */
export async function openRecordSource(api: PluginApi): Promise<RecordSource> {
  const isWindow = api.settings.read(recordWhatSetting) === 'window' && canRecordWindow();
  return isWindow ? openWindow() : openStage(api);
}
