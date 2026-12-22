import { EYE_SHINE_COLOR, INK_COLOR, PICTURE_EDGE_COLOR, SHELL_COLORS, SKIN_COLOR } from './colors';

function flipper(x: number, y: number, angle: number): string {
  return `<ellipse cx="${x}" cy="${y}" rx="11" ry="6" transform="rotate(${angle} ${x} ${y})"/>`;
}

const TAIL = '<path d="M-4 26 Q0 36 4 26 Z"/>';
const HEAD = '<ellipse cx="0" cy="-28" rx="10" ry="11"/>';
const SHELL = '<ellipse cx="0" cy="4" rx="22" ry="25"/>';
const SKIN_PARTS = [
  TAIL,
  flipper(-19, -12, -30),
  flipper(19, -12, 30),
  flipper(-17, 18, 35),
  flipper(17, 18, -35),
  HEAD,
].join('');

// Seen from above, facing up, so the head shows the heading. Drawn in a 64 × 80 box, centred on the shell.
function drawTurtle(shellColor: string): string {
  const inkLine = `stroke="${INK_COLOR}" stroke-width="2.5"`;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-32 -42 64 80">',
    // The light edge keeps the dark outline in sight on a dark stage.
    `<g stroke="${PICTURE_EDGE_COLOR}" stroke-width="5.5">${SKIN_PARTS}${SHELL}</g>`,
    `<g fill="${SKIN_COLOR}" ${inkLine}>${SKIN_PARTS}</g>`,
    `<circle cx="-4.5" cy="-31" r="2.4" fill="${INK_COLOR}"/>`,
    `<circle cx="4.5" cy="-31" r="2.4" fill="${INK_COLOR}"/>`,
    `<circle cx="-3.8" cy="-32" r="0.9" fill="${EYE_SHINE_COLOR}"/>`,
    `<circle cx="5.2" cy="-32" r="0.9" fill="${EYE_SHINE_COLOR}"/>`,
    `<g fill="${shellColor}" ${inkLine}>${SHELL}</g>`,
    `<path d="M0 -12 L9 -6 L9 5 L0 11 L-9 5 L-9 -6 Z" fill="none" stroke="${INK_COLOR}" stroke-opacity="0.35" stroke-width="2"/>`,
    '</svg>',
  ].join('');
}

// Made once for each shell colour, so moving a turtle never builds a new picture.
const PICTURES = SHELL_COLORS.map(
  (shellColor) => `data:image/svg+xml,${encodeURIComponent(drawTurtle(shellColor))}`,
);

/** The turtle picture with this shell colour, as an image URL the stage can show. */
export function turtlePicture(shell: number): string {
  return PICTURES[shell % PICTURES.length] ?? '';
}
