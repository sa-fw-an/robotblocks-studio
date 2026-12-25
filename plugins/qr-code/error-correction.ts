// Reed-Solomon error correction. Its numbers are bytes, with their own way to multiply that always gives a byte.
const FIELD = 0x11d;

function multiply(first: number, second: number): number {
  let product = 0;
  for (let bit = 7; bit >= 0; bit -= 1) {
    product = (product << 1) ^ ((product >>> 7) * FIELD);
    product ^= ((second >>> bit) & 1) * first;
  }
  return product;
}

// The product of (x - 1)(x - 2)(x - 4)… with `count` factors, highest power first, without its first 1.
function makeDivisor(count: number): number[] {
  let divisor = [...Array<number>(count - 1).fill(0), 1];
  let root = 1;
  for (let factor = 0; factor < count; factor += 1) {
    const before = divisor;
    divisor = before.map((value, index) => multiply(value, root) ^ (before[index + 1] ?? 0));
    root = multiply(root, 2);
  }
  return divisor;
}

/** The `count` extra bytes that let a reader find and mend wrong bytes in `data`. */
export function mendingBytesFor(data: readonly number[], count: number): number[] {
  const divisor = makeDivisor(count);
  let rest = Array<number>(count).fill(0);
  for (const byte of data) {
    const factor = byte ^ (rest[0] ?? 0);
    const moved = [...rest.slice(1), 0];
    rest = moved.map((value, index) => value ^ multiply(divisor[index] ?? 0, factor));
  }
  return rest;
}
