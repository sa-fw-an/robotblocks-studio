// Turning bytes into text a few at a time, so a big save file never holds too many arguments in one call.
const CHUNK_BYTES = 0x8000;

/** The bytes as base64 text, the way they travel inside JSON. */
export function bytesToBase64(bytes: Uint8Array): string {
  let text = '';
  for (let start = 0; start < bytes.length; start += CHUNK_BYTES) {
    text += String.fromCharCode(...bytes.subarray(start, start + CHUNK_BYTES));
  }
  return btoa(text);
}

/** The bytes in base64 text. The text must be checked as base64 first. */
export function base64ToBytes(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
}
