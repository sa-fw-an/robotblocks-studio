import { expect, test } from 'vitest';
import { notes, start } from '../ask-check/asks/open-projects';
import { keepsPicture } from '../ask-check/checks/change-checks';
import {
  drawsCircleInside,
  drawsCircles,
  drawsColors,
  drawsGrowingCircles,
  drawsPolygons,
  drawsShapes,
  drawsWhileItPlays,
  fillsNothing,
  fillsStage,
  stacksColors,
  usesColors,
  writes,
} from '../ask-check/checks/picture-checks';
import { isColor } from '../ask-check/shapes';
import type { ColorName, Rgb } from '../ask-check/shapes';
import { song, testChecks } from './ask-check-base';

// Hues, as the app's color blocks take them.
const [RED, YELLOW, GREEN, BLUE] = [0, 20, 40, 70];

const go = (x: number, y: number) =>
  `await mouse.penUp(); await mouse.setXY(${x}, ${y}); await mouse.setHeading(0); await mouse.penDown();`;
const circle = (x: number, y: number, radius: number) =>
  `${go(x - radius, y)} await mouse.arc(360, ${radius});`;
const polygon = (x: number, y: number, corners: number, side = 200) =>
  `${go(x, y)} for (let i = 0; i < ${corners}; i++) { await mouse.forward(${side}); await mouse.right(${360 / corners}); }`;
const fill = (body: string) => `await mouse.fill(async () => { ${body} });`;
const color = (hue: number) => `await mouse.setColor(${hue});`;

// Four corners by place, not by turning.
const SQUARE_BY_PLACE = `${go(0, 0)} await mouse.setXY(0, 200); await mouse.setXY(200, 200); await mouse.setXY(200, 0); await mouse.setXY(0, 0);`;
const FOUR_SIDES = 'await mouse.forward(90); await mouse.right(90);'.repeat(4);
const SQUARE = polygon(0, 0, 4);
const FLAG = [RED, YELLOW, GREEN].map(
  (hue, row) => `${color(hue)} ${fill(polygon(0, -row * 200, 4))}`,
);

testChecks([
  [
    'drawsShapes',
    drawsShapes(2),
    [song(SQUARE + circle(-300, 0, 50))],
    [song(SQUARE), song(`${SQUARE}${circle(0, 0, 9)} await mouse.clear(); ${SQUARE}`)],
  ],
  [
    'drawsColors',
    drawsColors('red', 'blue'),
    [
      song(`${color(RED)} ${SQUARE} ${color(BLUE)} ${SQUARE}`),
      song(`await mouse.setBackground(${BLUE}); ${color(RED)} ${SQUARE}`),
    ],
    [song(`${color(RED)} ${SQUARE}`)],
  ],
  ['usesColors', usesColors(3), [song(FLAG.join('\n'))], [song(color(RED) + SQUARE + SQUARE)]],
  [
    'drawsCircles',
    drawsCircles(1),
    [song(circle(0, 0, 80)), song(fill(circle(0, 0, 80))), song(polygon(0, 0, 36, 20))],
    [
      song(SQUARE),
      song(`${go(0, 0)} await mouse.arc(270, 80);`),
      song('await mouse.bezier(100, 200);'),
    ],
  ],
  [
    'drawsPolygons',
    drawsPolygons(4),
    [song(SQUARE), song(SQUARE_BY_PLACE), song(fill(SQUARE))],
    [
      song(polygon(0, 0, 3)),
      song(circle(0, 0, 90)),
      song(`${go(0, 0)} await mouse.forward(90); await mouse.right(90); await mouse.forward(90);`),
    ],
  ],
  [
    'drawsPolygons, from one corner',
    drawsPolygons(4, 3),
    [song(`${FOUR_SIDES} await mouse.right(30);`.repeat(3))],
    [song(FOUR_SIDES.repeat(2))],
  ],
  [
    'drawsPolygons in a color',
    drawsPolygons(6, 1, 'red'),
    [song(color(RED) + polygon(0, 0, 6))],
    [song(color(BLUE) + polygon(0, 0, 6))],
  ],
  [
    'fillsStage',
    fillsStage(150, 150),
    [song(SQUARE)],
    [
      song(polygon(0, 0, 4, 50)),
      song(`await mouse.wrap('off', async () => { ${polygon(900, 900, 4)} });`),
      song(notes('C4')),
    ],
  ],
  [
    'stacksColors',
    stacksColors('red', 'yellow', 'green'),
    [song(FLAG.join('\n')), song(FLAG.toReversed().join('\n'))],
    [
      song(
        color(GREEN) +
          fill(polygon(0, 0, 4)) +
          color(YELLOW) +
          fill(polygon(0, -200, 4)) +
          color(RED) +
          fill(polygon(0, -400, 4)),
      ),
    ],
  ],
  [
    'writes',
    writes(/zoya/i),
    [
      song("await mouse.write('ZOYA', 90);"),
      song("await mouse.print('Zoya');"),
      song("await mouse.write('ZO', 90); await mouse.write('YA', 90);"),
      song("await mouse.print('Zo-'); await mouse.print('ya');"),
    ],
    [song("await mouse.write('ZOE', 90);"), song(SQUARE)],
  ],
  [
    'drawsGrowingCircles',
    drawsGrowingCircles,
    [song(circle(-200, 0, 20) + circle(0, 0, 40) + circle(200, 0, 60))],
    [song(circle(-200, 0, 20) + circle(0, 0, 60) + circle(200, 0, 40))],
  ],
  [
    'drawsCircleInside',
    drawsCircleInside('blue', 'yellow'),
    [song(color(BLUE) + SQUARE + color(YELLOW) + circle(100, 100, 40))],
    [song(color(BLUE) + SQUARE + color(YELLOW) + circle(-100, 100, 40))],
  ],
  ['fillsNothing', fillsNothing, [song(SQUARE)], [song(fill(SQUARE))]],
  [
    'drawsWhileItPlays',
    drawsWhileItPlays,
    [
      { code: start(1, notes('C4 D4 E4')) + start(2, SQUARE) },
      song(notes('C4') + SQUARE + notes('D4')),
    ],
    [song(notes('C4 D4 E4') + SQUARE)],
  ],
  [
    'keepsPicture',
    keepsPicture,
    [{ before: start(1, SQUARE), code: start(1, color(BLUE) + SQUARE + polygon(-300, 0, 3)) }],
    [{ before: start(1, SQUARE), code: start(1, polygon(-300, 0, 3)) }],
  ],
]);

test('each color goes by the name people give it, and by no far name', () => {
  const named: [Rgb, ColorName, ColorName][] = [
    [[255, 0, 0], 'red', 'blue'],
    [[255, 153, 51], 'orange', 'green'],
    [[255, 215, 0], 'yellow', 'red'],
    [[19, 136, 8], 'green', 'yellow'],
    [[0, 0, 128], 'blue', 'orange'],
    [[135, 206, 235], 'blue', 'white'],
    [[128, 0, 128], 'purple', 'green'],
    [[139, 69, 19], 'brown', 'purple'],
    [[255, 255, 255], 'white', 'dark'],
    [[25, 25, 60], 'dark', 'white'],
  ];
  for (const [color, right, wrong] of named) {
    expect(isColor(color, right), right).toBe(true);
    expect(isColor(color, wrong), `${right} as ${wrong}`).toBe(false);
  }
});
