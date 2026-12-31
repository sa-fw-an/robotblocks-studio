import { strToU8, zipSync } from 'fflate';

const MEGABYTE = 1024 * 1024;

// Writes a bigger size into the zip's list of entries, as a "zip bomb" would claim.
function claimEverySize(zip: Uint8Array, claimedBytes: number): Uint8Array {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const CENTRAL_ENTRY = 0x02014b50;
  const SIZE_OFFSET = 24;
  for (let offset = 0; offset < zip.length - 4; offset++) {
    if (view.getUint32(offset, true) === CENTRAL_ENTRY) {
      view.setUint32(offset + SIZE_OFFSET, claimedBytes, true);
    }
  }
  return zip;
}

/** A small backup zip whose projects each claim to unpack to this many MB. */
export function makeHugeLookingBackup(projectCount: number, megabytesEach: number): Uint8Array {
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (let i = 0; i < projectCount; i++) {
    entries[`projects/p${i}.rbs`] = [strToU8('{}'), { level: 0 }];
  }
  return claimEverySize(zipSync(entries), megabytesEach * MEGABYTE);
}

/** A small save file whose project claims to unpack to 30 MB. */
export function makeHugeLookingSaveFile(): Uint8Array {
  const zip = zipSync({ 'project.json': [strToU8('{}'), { level: 0 }] });
  return claimEverySize(zip, 30 * MEGABYTE);
}
