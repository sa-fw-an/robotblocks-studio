const QUOTE = 0x22;
const BACKSLASH = 0x5c;
// A comma, `[` and `{`: each starts one more part.
const PART_STARTS = new Set([0x2c, 0x5b, 0x7b]);

/** Whether a JSON text holds more than `most` parts, like fields and items of lists. Each becomes a value many times
 * its size once parsed, so a small text of only `{},{},{}` can fill the memory: this counts them without parsing. */
export function hasTooManyParts(json: Buffer, most: number): boolean {
  let parts = 0;
  let isInText = false;
  for (let at = 0; at < json.length; at += 1) {
    const byte = json[at];
    if (byte === QUOTE) isInText = !isInText;
    else if (isInText && byte === BACKSLASH) at += 1;
    else if (!isInText && byte !== undefined && PART_STARTS.has(byte)) parts += 1;
    if (parts > most) return true;
  }
  return false;
}
