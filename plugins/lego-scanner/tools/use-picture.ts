import { useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { CameraPhotoService } from '../../camera/services';
import { readFileAsUrl, readPicture } from '../read-picture';
import type { Picture } from '../scan-picture';

/** The picture under the grid: where it is shown from, and its pixels for scanning again. */
export type ShownPicture = { url: string; pixels: Picture };

/** Hands a new picture's pixels on to be scanned, and says how it went by a text key. */
type PictureHandlers = { scan: (pixels: Picture) => void; say: (key: string) => void };

/** The picture under the grid, from a chosen file or a camera photo; the camera only while its plugin is on. */
export function usePicture(api: PluginApi, { scan, say }: PictureHandlers) {
  const [picture, setPicture] = useState<ShownPicture | undefined>(undefined);
  const camera = api.services.find<CameraPhotoService>('camera.photo');

  const showPicture = async (url: string) => {
    const pixels = await readPicture(url).catch(() => undefined);
    if (pixels === undefined) {
      say('notAPicture');
      return;
    }
    setPicture({ url, pixels });
    scan(pixels);
    say('scanned');
  };
  const showFile = async (file: File) => {
    const url = await readFileAsUrl(file).catch(() => undefined);
    if (url === undefined) say('notAPicture');
    else await showPicture(url);
  };
  const takePhoto = async (photos: CameraPhotoService) => {
    const photo = await photos.takePhoto();
    if (photo === undefined) say('cameraRefused');
    else await showPicture(photo);
  };

  return {
    picture,
    showFile,
    takePhoto: camera === undefined ? undefined : () => takePhoto(camera),
  };
}
