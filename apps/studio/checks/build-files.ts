const MEDIA_EXTENSIONS = [
  'wav',
  'mp3',
  'ogg',
  'm4a',
  'flac',
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'svg',
];

/** Sounds and pictures. The build writes them to assets/media/. */
export const MEDIA_FILE = new RegExp(`\\.(${MEDIA_EXTENSIONS.join('|')})$`);

/** The files the service worker's build list names. Media is in it, so an update keeps unchanged media cached. */
export const BUILD_FILE_PATTERNS = [`**/*.{js,css,html,webmanifest,${MEDIA_EXTENSIONS.join(',')}}`];
