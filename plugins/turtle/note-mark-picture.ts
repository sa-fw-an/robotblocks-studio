import { INK_COLOR, PICTURE_EDGE_COLOR, SHELL_COLORS } from './colors';

// An eighth note (♪), drawn in a 20 × 24 box: a head in the turtle's shell colour, a stem and a flag.
function drawNoteMark(shellColor: string): string {
  const lines = '<path d="M12.5 18 L12.5 3"/><path d="M12.5 3 Q18.5 6 17 12"/>';
  const head = '<ellipse cx="8.5" cy="18.5" rx="5" ry="3.8" transform="rotate(-20 8.5 18.5)"/>';
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 24" stroke-linecap="round">',
    `<g fill="none" stroke="${PICTURE_EDGE_COLOR}" stroke-width="4">${lines}${head}</g>`,
    `<g fill="none" stroke="${INK_COLOR}" stroke-width="2.2">${lines}</g>`,
    `<g fill="${shellColor}" stroke="${INK_COLOR}" stroke-width="1.8">${head}</g>`,
    '</svg>',
  ].join('');
}

// Made once for each shell colour, so a note never builds a new picture.
const PICTURES = SHELL_COLORS.map(
  (shellColor) => `data:image/svg+xml,${encodeURIComponent(drawNoteMark(shellColor))}`,
);

/** The ♪ picture in this shell colour, as an image URL the stage can show. */
export function noteMarkPicture(shell: number): string {
  return PICTURES[shell % PICTURES.length] ?? '';
}
