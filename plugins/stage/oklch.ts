// OKLCH is Björn Ottosson's public OKLab colour space in polar form: equal steps in it look equal to the eye.
// The numbers below are his published conversion matrices.

type Triple = [number, number, number];
type Matrix = [Triple, Triple, Triple];

/** A colour as OKLCH: lightness 0 (black) to 1 (white), chroma 0 (grey) and up, hue angle in degrees. */
type Oklch = { lightness: number; chroma: number; angle: number };

/** A screen colour with each channel from 0 to 1. Channels outside that range can't be shown. */
export type ScreenRgb = { red: number; green: number; blue: number };

const LMS_FROM_LINEAR_RGB: Matrix = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
];
const LAB_FROM_LMS: Matrix = [
  [0.2104542553, 0.793617785, -0.0040720468],
  [1.9779984951, -2.428592205, 0.4505937099],
  [0.0259040371, 0.7827717662, -0.808675766],
];
const LMS_FROM_LAB: Matrix = [
  [1, 0.3963377774, 0.2158037573],
  [1, -0.1055613458, -0.0638541728],
  [1, -0.0894841775, -1.291485548],
];
const LINEAR_RGB_FROM_LMS: Matrix = [
  [4.0767416621, -3.3077115913, 0.2309699292],
  [-1.2684380046, 2.6097574011, -0.3413193965],
  [-0.0041960863, -0.7034186147, 1.707614701],
];

// The sRGB curve: screens store channels brighter than the light they give (the sRGB standard).
const SRGB_CURVE_START = 0.04045;
const LINEAR_CURVE_START = 0.0031308;
const SRGB_STRAIGHT_SLOPE = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_SCALE = 1.055;
const SRGB_POWER = 2.4;
const DEGREES_PER_RADIAN = 180 / Math.PI;
const FULL_TURN_DEGREES = 360;

function multiply(matrix: Matrix, [first, second, third]: Triple): Triple {
  const [top, middle, bottom] = matrix;
  return [
    top[0] * first + top[1] * second + top[2] * third,
    middle[0] * first + middle[1] * second + middle[2] * third,
    bottom[0] * first + bottom[1] * second + bottom[2] * third,
  ];
}

function toLinear(channel: number): number {
  if (channel <= SRGB_CURVE_START) return channel / SRGB_STRAIGHT_SLOPE;
  return ((channel + SRGB_OFFSET) / SRGB_SCALE) ** SRGB_POWER;
}

function toScreen(channel: number): number {
  if (channel <= LINEAR_CURVE_START) return channel * SRGB_STRAIGHT_SLOPE;
  return SRGB_SCALE * channel ** (1 / SRGB_POWER) - SRGB_OFFSET;
}

/** The screen colour for an OKLCH colour. It may fall outside 0 to 1 when the screen can't show it. */
export function oklchToScreen({ lightness, chroma, angle }: Oklch): ScreenRgb {
  const radians = angle / DEGREES_PER_RADIAN;
  const lab: Triple = [lightness, chroma * Math.cos(radians), chroma * Math.sin(radians)];
  const [long, medium, short] = multiply(LMS_FROM_LAB, lab);
  const cubed: Triple = [long ** 3, medium ** 3, short ** 3];
  const [red, green, blue] = multiply(LINEAR_RGB_FROM_LMS, cubed);
  return { red: toScreen(red), green: toScreen(green), blue: toScreen(blue) };
}

/** The OKLCH colour for a screen colour. The angle is from 0 up to 360. */
export function screenToOklch({ red, green, blue }: ScreenRgb): Oklch {
  const linear: Triple = [toLinear(red), toLinear(green), toLinear(blue)];
  const [long, medium, short] = multiply(LMS_FROM_LINEAR_RGB, linear);
  const cubeRoots: Triple = [Math.cbrt(long), Math.cbrt(medium), Math.cbrt(short)];
  const [lightness, greenToRed, blueToYellow] = multiply(LAB_FROM_LMS, cubeRoots);
  const angle = Math.atan2(blueToYellow, greenToRed) * DEGREES_PER_RADIAN;
  return {
    lightness,
    chroma: Math.hypot(greenToRed, blueToYellow),
    angle: (angle + FULL_TURN_DEGREES) % FULL_TURN_DEGREES,
  };
}
