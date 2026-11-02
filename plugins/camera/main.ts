import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import cameraBlock from './blocks/camera';
import videoBlock from './blocks/video';
import stopCameraBlock from './blocks/stop-camera';
import { browserCameraDevices, makeCamera, takePhoto } from './camera';
import type { Camera, CameraDevices } from './camera';
import colors from './colors';
import type { CameraPhotoService } from './services';

const CAMERA_BLOCKS = new Set(['camera.camera', 'camera.video']);

// `stop` is handed no api, so this is its only way to let go of the camera (03 §15).
let startedCamera: Camera | undefined;

function usesCamera(api: PluginApi): boolean {
  return Object.values(api.program.read().blocks).some((block) => CAMERA_BLOCKS.has(block.name));
}

/** The camera plugin's contents, on these browser parts, so a test can hand in fakes. */
export function makeCameraPlugin(devices: CameraDevices) {
  return definePlugin({
    blocks: [cameraBlock, videoBlock, stopCameraBlock],
    palettes: [{ name: 'camera', color: 'camera', icon: 'camera' }],
    colors,
    start(api) {
      const camera = makeCamera(devices, api.engine);
      startedCamera = camera;
      api.services.provide('camera', camera);
      // A tool's photo is its own short stream, so it never opens or closes the one Play uses.
      const photo: CameraPhotoService = { takePhoto: () => takePhoto(devices) };
      api.services.provide('camera.photo', photo);
      // A run that ends by itself never calls `stopped`, so the camera is let go here too.
      api.messages.on('run.finished', () => {
        camera.close();
      });
    },
    stop() {
      startedCamera?.close();
      startedCamera = undefined;
    },
    run: {
      // Play is the click that may ask for the camera; a headless run never asks (04 §11.6, 07 §13.2).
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
