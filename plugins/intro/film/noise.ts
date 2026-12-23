// Smooth random patterns for the world: value noise, layered noise and ridges for mountains.
// They are made from the spot alone, so every run of the film looks the same.

function hash(x: number, y: number): number {
  const wave = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return wave - Math.floor(wave);
}

/** Smooth noise between 0 and 1. */
function valueNoise(x: number, y: number): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const across = x - left;
  const down = y - top;
  const ux = across * across * (3 - 2 * across);
  const uy = down * down * (3 - 2 * down);
  const topLeft = hash(left, top);
  const topRight = hash(left + 1, top);
  const bottomLeft = hash(left, top + 1);
  const bottomRight = hash(left + 1, top + 1);
  return (
    topLeft +
    (topRight - topLeft) * ux +
    (bottomLeft - topLeft) * uy +
    (topLeft - topRight - bottomLeft + bottomRight) * ux * uy
  );
}

/** Several layers of noise, each finer and fainter: soft natural shapes, about 0 to 1. */
export function fbm(x: number, y: number, layers: number): number {
  let sum = 0;
  let strength = 0.5;
  let scale = 1;
  for (let i = 0; i < layers; i++) {
    sum += strength * valueNoise(x * scale, y * scale);
    scale *= 2.03;
    strength *= 0.5;
  }
  return sum;
}

const RIDGE_LAYERS = 6;

/** Sharp ridges with crisp crests, like a mountain range, about 0 to 1. */
export function ridged(x: number, y: number): number {
  let sum = 0;
  let strength = 0.55;
  let scale = 1;
  let weight = 1;
  for (let i = 0; i < RIDGE_LAYERS; i++) {
    let ridge = 1 - Math.abs(valueNoise(x * scale, y * scale) * 2 - 1);
    ridge *= ridge * weight;
    weight = Math.min(1, ridge * 2);
    sum += strength * ridge;
    scale *= 2.1;
    strength *= 0.5;
  }
  return sum;
}
