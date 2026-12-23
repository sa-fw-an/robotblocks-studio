import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import type { RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { CameraStreamService, CameraStreamState } from '../../camera/services';
import { readVideoFrame, videoFrameUrl } from '../read-picture';
import type { Picture } from '../scan-picture';
import type { ShownPicture } from './use-picture';

// The grid reads a new frame this often: calm to watch, and quick enough to follow bricks moved by hand.
const LIVE_SCAN_MILLISECONDS = 500;

// Without the camera plugin there is no live camera, and it never changes.
const noChanges = () => () => undefined;
const alwaysOff = (): CameraStreamState => 'off';

/** Hands each new frame on to be scanned, and says how the camera is by a text key. */
type LiveHandlers = { scanFrame: (pixels: Picture) => void; say: (key: string) => void };

type VideoRef = RefObject<HTMLVideoElement | null>;

// A frame can be read once the video knows its size; before that it has none.
function readyVideo(video: VideoRef): HTMLVideoElement | undefined {
  const shown = video.current;
  return shown === null || shown.videoWidth === 0 ? undefined : shown;
}

// While live, the frame on screen is read with a page timer: a preview, not program time.
function useFrameReading(video: VideoRef, isLive: boolean, onFrame: (pixels: Picture) => void) {
  const readFrame = useEffectEvent(() => {
    const shown = readyVideo(video);
    if (shown !== undefined) onFrame(readVideoFrame(shown));
  });
  useEffect(() => {
    if (!isLive) return undefined;
    const ticker = setInterval(readFrame, LIVE_SCAN_MILLISECONDS);
    return () => {
      clearInterval(ticker);
    };
  }, [isLive]);
}

// The video shows the stream while live, and lets go of it after.
function useVideoSource(video: VideoRef, stream: MediaStream | undefined) {
  useEffect(() => {
    if (video.current !== null) video.current.srcObject = stream ?? null;
  }, [video, stream]);
}

/** The live camera under the grid, only while the camera plugin is on: start it, read its frames, and Capture one. */
export function useLiveCamera(api: PluginApi, { scanFrame, say }: LiveHandlers) {
  const camera = api.services.find<CameraStreamService>('camera.stream');
  const state = useSyncExternalStore(camera?.listen ?? noChanges, camera?.state ?? alwaysOff);
  const [stream, setStream] = useState<MediaStream | undefined>(undefined);
  const [frame, setFrame] = useState<Picture | undefined>(undefined);
  const video = useRef<HTMLVideoElement>(null);
  // Turning the camera plugin off ends the stream too, so the state has the last word.
  const liveStream = state === 'live' ? stream : undefined;

  // Closing the tool lets go of the camera, so its light goes off.
  useEffect(() => () => camera?.stop(), [camera]);
  useVideoSource(video, liveStream);
  useFrameReading(video, liveStream !== undefined, (pixels) => {
    setFrame(pixels);
    scanFrame(pixels);
  });

  const stop = () => {
    camera?.stop();
    setStream(undefined);
    setFrame(undefined);
  };
  const start = async (live: CameraStreamService) => {
    say('asking');
    const started = await live.start();
    setStream(started);
    if (started !== undefined) say('live');
    // No video also comes when the user chose a file or closed the tool before answering.
    else if (live.state() === 'refused') say('cameraRefused');
  };
  return {
    isLive: liveStream !== undefined,
    video,
    frame: liveStream === undefined ? undefined : frame,
    start: camera === undefined ? undefined : () => start(camera),
    stop,
    // The frame on screen now, kept at full size to show and small to scan; the camera is let go.
    capture: (): ShownPicture | undefined => {
      const shown = readyVideo(video);
      if (shown === undefined) return undefined;
      const picture = { url: videoFrameUrl(shown), pixels: readVideoFrame(shown) };
      stop();
      return picture;
    },
  };
}
