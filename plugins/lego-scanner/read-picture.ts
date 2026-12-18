import type { Picture } from './scan-picture';

// The picture is made this small before it is scanned: plenty for a grid of 8 rows, and quick.
const LONGEST_SIDE = 320;

/** Reads a chosen file as a `data:` URL, so a chosen picture and a camera photo are shown the same way. */
export function readFileAsUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('The file could not be read'));
    };
    reader.readAsDataURL(file);
  });
}

// A JPEG at 90% keeps a captured frame sharp and still small enough to keep as a `data:` URL.
const CAPTURE_TYPE = 'image/jpeg';
const CAPTURE_QUALITY = 0.9;

function drawingOn(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser cannot draw the picture');
  return context;
}

// Made small first, so the scan is quick.
function smallPixels(source: CanvasImageSource, width: number, height: number): Picture {
  const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = drawingOn(canvas);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** The pixels of a picture, made small first. Rejects when the browser can't read it as a picture. */
export async function readPicture(url: string): Promise<Picture> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return smallPixels(image, image.naturalWidth, image.naturalHeight);
}

/** The pixels of the frame a live video shows now, made small like a picture. */
export function readVideoFrame(video: HTMLVideoElement): Picture {
  return smallPixels(video, video.videoWidth, video.videoHeight);
}

/** The frame a live video shows now, at full size, as a `data:` URL to keep as the picture. */
export function videoFrameUrl(video: HTMLVideoElement): string {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  drawingOn(canvas).drawImage(video, 0, 0);
  return canvas.toDataURL(CAPTURE_TYPE, CAPTURE_QUALITY);
}
