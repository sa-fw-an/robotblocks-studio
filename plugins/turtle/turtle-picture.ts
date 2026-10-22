import { EYE_SHINE_COLOR, INK_COLOR, SHELL_COLORS, SKIN_COLOR } from './colors';

// Seen from above, facing up, so the head shows the heading. Drawn in a 64 × 80 box, centred on the shell.
function drawTurtle(shellColor: string): string {
  const skin = `fill="${SKIN_COLOR}" stroke="${INK_COLOR}" stroke-width="2.5"`;
  const flipper = (x: number, y: number, angle: number) =>
    `<ellipse cx="${x}" cy="${y}" rx="11" ry="6" transform="rotate(${angle} ${x} ${y})" ${skin}/>`;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-32 -42 64 80">',
    `<path d="M-4 26 Q0 36 4 26 Z" ${skin}/>`,
    flipper(-19, -12, -30),
    flipper(19, -12, 30),
    flipper(-17, 18, 35),
    flipper(17, 18, -35),
    `<ellipse cx="0" cy="-28" rx="10" ry="11" ${skin}/>`,
    `<circle cx="-4.5" cy="-31" r="2.4" fill="${INK_COLOR}"/>`,
    `<circle cx="4.5" cy="-31" r="2.4" fill="${INK_COLOR}"/>`,
    `<circle cx="-3.8" cy="-32" r="0.9" fill="${EYE_SHINE_COLOR}"/>`,
    `<circle cx="5.2" cy="-32" r="0.9" fill="${EYE_SHINE_COLOR}"/>`,
    `<ellipse cx="0" cy="4" rx="22" ry="25" fill="${shellColor}" stroke="${INK_COLOR}" stroke-width="2.5"/>`,
    `<path d="M0 -12 L9 -6 L9 5 L0 11 L-9 5 L-9 -6 Z" fill="none" stroke="${INK_COLOR}" stroke-opacity="0.35" stroke-width="2"/>`,
    '</svg>',
  ].join('');
}

// Made once for each shell colour, so moving a turtle never builds a new picture.
const PICTURES = SHELL_COLORS.map(
  (shellColor) => `data:image/svg+xml,${encodeURIComponent(drawTurtle(shellColor))}`,
);

/** The turtle picture for this turtle number, as an image URL the stage can show. */
export function turtlePicture(number: number): string {
  return PICTURES[number % PICTURES.length] ?? '';
}
