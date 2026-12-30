import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import cameraBlock from './blocks/camera';
import videoBlock from './blocks/video';
import stopCameraBlock from './blocks/stop-camera';
import { browserCameraDevices, makeCamera, takePhoto } from './camera';
import type { Camera, CameraDevices } from './camera';
import colors from './colors';
import { makeLiveStream } from './live-stream';
import type { CameraPhotoService, CameraStreamService } from './services';

const CAMERA_BLOCKS = new Set(['camera.camera', 'camera.video']);

function usesCamera(api: PluginApi): boolean {
  return Object.values(api.program.read().blocks).some((block) => CAMERA_BLOCKS.has(block.name));
}

/** The camera plugin's contents, on these browser parts, so a test can hand in fakes. */
export function makeCameraPlugin(devices: CameraDevices) {
  return definePlugin({
    privacy: 'camera.privacy',
    blocks: [cameraBlock, videoBlock, stopCameraBlock],
    palettes: [{ name: 'camera', color: 'camera', icon: 'camera', area: 'media' }],
    colors,
    start(api) {
      const camera = makeCamera(devices, api.engine);
      api.services.provide('camera', camera);
      // A tool's photo is its own short stream, so it never opens or closes the one Play uses.
      const photo: CameraPhotoService = { takePhoto: () => takePhoto(devices) };
      api.services.provide('camera.photo', photo);
      // A tool's live video is its own stream too, kept until the tool stops it or closes.
      api.services.provide('camera.stream', makeLiveStream(devices));
      // A run that ends by itself never calls `stopped`, so the camera is let go here too.
      api.messages.on('run.finished', () => {
        camera.close();
      });
    },
    stop(api) {
      api.services.get<Camera>('camera').close();
      api.services.get<CameraStreamService>('camera.stream').stop();
    },
    run: {
      // Play is the click that may ask for the camera; a headless run never asks.
      async prepare(api, run) {
        if (run.isHeadless || !usesCamera(api)) return;
        const isOpen = await api.services.get<Camera>('camera').open();
        if (!isOpen) api.announce('refused');
      },
      stopped(api) {
        api.services.get<Camera>('camera').close();
      },
    },
  });
}

export default makeCameraPlugin(browserCameraDevices);
