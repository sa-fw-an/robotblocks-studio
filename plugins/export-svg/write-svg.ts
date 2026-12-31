import { onlyXmlSigns } from '@rbs/plugin-api';
import type { StageColor, StageDrawing, StageEndPicture, StagePoint } from '../stage/services';

// The stage is 1200 by 900 stage units, with the origin in the middle and y going up.
const STAGE_WIDTH = 1200;
const STAGE_HEIGHT = 900;
const FULL_TRANSLUCENCY = 100;
// Two decimals keep lines exact to a hundredth of a unit and the file the same every time.
const DECIMALS = 100;

/** Gives the CSS colour of a stage colour, like the `stage.picture` service does. */
type ColorToCss = (color: StageColor) => string;

const XML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

// Words and fonts come from the project, so they are always written as text, never as markup.
function escapeXml(text: string): string {
  return onlyXmlSigns(text).replace(/[&<>"']/g, (sign) => XML_ESCAPES[sign] ?? sign);
}

function writeNumber(value: number): string {
  const rounded = Math.round(value * DECIMALS) / DECIMALS;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

// SVG has y going down from the top-left corner, so each stage point is moved and flipped.
function toSvgPoint(point: StagePoint, middle: StagePoint): [string, string] {
  const x = point.x - middle.x + STAGE_WIDTH / 2;
  const y = middle.y - point.y + STAGE_HEIGHT / 2;
  return [writeNumber(x), writeNumber(y)];
}

function writePoints(points: readonly StagePoint[], middle: StagePoint): string {
  return points.map((point) => toSvgPoint(point, middle).join(',')).join(' ');
}

function opacityOf(translucency: number): string {
  if (translucency === 0) return '';
  return ` opacity="${writeNumber(1 - translucency / FULL_TRANSLUCENCY)}"`;
}

// The stage draws a tab or a line break as a space, and shows every space. An SVG viewer drops the
// spaces at the ends and all but one of several, unless told to keep them.
function writeWords(text: string): string {
  const words = escapeXml(text.replace(/[\t\n\f\r]/g, ' '));
  const keepSpaces = /^ | $| {2}/.test(words) ? ' xml:space="preserve"' : '';
  return `${keepSpaces}>${words}</text>`;
}

function writeDrawing(drawing: StageDrawing, middle: StagePoint, toCss: ColorToCss): string {
  switch (drawing.kind) {
    case 'line': {
      const { color, size, translucency } = drawing.pen;
      const stroke = `stroke="${toCss(color)}" stroke-width="${writeNumber(size)}"`;
      const ends = 'stroke-linecap="round" stroke-linejoin="round"';
      const points = writePoints(drawing.points, middle);
      return `<polyline points="${points}" fill="none" ${stroke} ${ends}${opacityOf(translucency)}/>`;
    }
    case 'fill': {
      const path = drawing.parts.map((part) => `M ${writePoints(part, middle)} Z`).join(' ');
      const opacity = opacityOf(drawing.translucency);
      return `<path d="${path}" fill="${toCss(drawing.color)}"${opacity}/>`;
    }
    case 'text': {
      const [x, y] = toSvgPoint(drawing.at, middle);
      // A heading turns clockwise from up, and so does an SVG rotation, since y goes down.
      const place = `transform="translate(${x} ${y}) rotate(${writeNumber(drawing.heading)})"`;
      const font = `font-family="${escapeXml(drawing.font)}" font-size="${writeNumber(drawing.size)}"`;
      const look = `fill="${toCss(drawing.pen.color)}"${opacityOf(drawing.pen.translucency)}`;
      return `<text ${place} ${font} ${look}${writeWords(drawing.text)}`;
    }
    case 'clear':
      return '';
  }
}

/** Writes the stage's picture as an SVG file: the background, unless left out for a clear one, then every line, fill and text, as vectors. */
export function writeSvg(
  picture: StageEndPicture,
  toCss: ColorToCss,
  hasBackground = true,
): string {
  const size = `width="${STAGE_WIDTH}" height="${STAGE_HEIGHT}"`;
  const viewBox = `viewBox="0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}"`;
  const lines = [
    `<svg xmlns="http://www.w3.org/2000/svg" ${size} ${viewBox}>`,
    hasBackground ? `<rect ${size} fill="${toCss(picture.background)}"/>` : '',
    ...picture.drawings.map((drawing) => writeDrawing(drawing, picture.middle, toCss)),
    '</svg>',
  ];
  return `${lines.filter((line) => line !== '').join('\n')}\n`;
}
