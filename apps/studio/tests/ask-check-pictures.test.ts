import { expect, test } from 'vitest';
import type { Check } from '../ask-check/ask-types';
import { notes, start } from '../ask-check/asks/open-projects';
import { keepsPicture } from '../ask-check/checks/change-checks';
import {
  drawsCircleInside,
  drawsCircles,
  drawsColors,
  drawsGrowingCircles,
  drawsNothing,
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
import { checkMade } from './ask-check-base';
import type { MadeAnswer } from './ask-check-base';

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
const picture = (body: string): MadeAnswer => ({ code: start(1, body) });

// Four corners by place, not by turning.
const SQUARE_BY_PLACE = `${go(0, 0)} await mouse.setXY(0, 200); await mouse.setXY(200, 200); await mouse.setXY(200, 0); await mouse.setXY(0, 0);`;
const SQUARE = polygon(0, 0, 4);
const FLAG = [RED, YELLOW, GREEN].map(
  (hue, row) => `${color(hue)} ${fill(polygon(0, -row * 200, 4))}`,
);

type Case = [name: string, check: Check, right: MadeAnswer[], wrong: MadeAnswer[]];

const CASES: Case[] = [
  [
    'drawsShapes',
    drawsShapes(2),
    [picture(SQUARE + circle(-300, 0, 50))],
    [picture(SQUARE), picture(`${SQUARE}${circle(0, 0, 9)} await mouse.clear(); ${SQUARE}`)],
  ],
  ['drawsNothing', drawsNothing, [picture(notes('C4'))], [picture(SQUARE)]],
  [
    'drawsColors',
    drawsColors('red', 'blue'),
    [
      picture(`${color(RED)} ${SQUARE} ${color(BLUE)} ${SQUARE}`),
      picture(`await mouse.setBackground(${BLUE}); ${color(RED)} ${SQUARE}`),
    ],
    [picture(`${color(RED)} ${SQUARE}`)],
  ],
  [
    'usesColors',
    usesColors(3),
    [picture(FLAG.join('\n'))],
    [picture(color(RED) + SQUARE + SQUARE)],
  ],
  [
    'drawsCircles',
    drawsCircles(1),
    [picture(circle(0, 0, 80)), picture(fill(circle(0, 0, 80))), picture(polygon(0, 0, 36, 20))],
    [
      picture(SQUARE),
      picture(`${go(0, 0)} await mouse.arc(270, 80);`),
      picture('await mouse.bezier(100, 200);'),
    ],
  ],
  [
    'drawsPolygons',
    drawsPolygons(4),
    [picture(SQUARE), picture(SQUARE_BY_PLACE), picture(fill(SQUARE))],
    [
      picture(polygon(0, 0, 3)),
      picture(circle(0, 0, 90)),
      picture(
        `${go(0, 0)} await mouse.forward(90); await mouse.right(90); await mouse.forward(90);`,
      ),
    ],
  ],
  [
    'drawsPolygons in a color',
    drawsPolygons(6, 1, 'red'),
    [picture(color(RED) + polygon(0, 0, 6))],
    [picture(color(BLUE) + polygon(0, 0, 6))],
  ],
  [
    'fillsStage',
    fillsStage(150, 150),
    [picture(SQUARE)],
    [
      picture(polygon(0, 0, 4, 50)),
      picture(`await mouse.wrap('off', async () => { ${polygon(900, 900, 4)} });`),
      picture(notes('C4')),
    ],
  ],
  [
    'stacksColors',
    stacksColors('red', 'yellow', 'green'),
    [picture(FLAG.join('\n')), picture(FLAG.toReversed().join('\n'))],
    [
      picture(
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
      picture("await mouse.write('ZOYA', 90);"),
      picture("await mouse.print('Zoya');"),
      picture("await mouse.write('ZO', 90); await mouse.write('YA', 90);"),
      picture("await mouse.print('Zo-'); await mouse.print('ya');"),
    ],
    [picture("await mouse.write('ZOE', 90);"), picture(SQUARE)],
  ],
  [
    'drawsGrowingCircles',
    drawsGrowingCircles,
    [picture(circle(-200, 0, 20) + circle(0, 0, 40) + circle(200, 0, 60))],
    [picture(circle(-200, 0, 20) + circle(0, 0, 60) + circle(200, 0, 40))],
  ],
  [
    'drawsCircleInside',
    drawsCircleInside('blue', 'yellow'),
    [picture(color(BLUE) + SQUARE + color(YELLOW) + circle(100, 100, 40))],
    [picture(color(BLUE) + SQUARE + color(YELLOW) + circle(-100, 100, 40))],
  ],
  ['fillsNothing', fillsNothing, [picture(SQUARE)], [picture(fill(SQUARE))]],
  [
    'drawsWhileItPlays',
    drawsWhileItPlays,
    [
      { code: start(1, notes('C4 D4 E4')) + start(2, SQUARE) },
      picture(notes('C4') + SQUARE + notes('D4')),
    ],
    [picture(notes('C4 D4 E4') + SQUARE)],
  ],
  [
    'keepsPicture',
    keepsPicture,
    [{ before: start(1, SQUARE), code: start(1, color(BLUE) + SQUARE + polygon(-300, 0, 3)) }],
    [{ before: start(1, SQUARE), code: start(1, polygon(-300, 0, 3)) }],
  ],
];

test.each(CASES)(
  '%s takes each right answer and turns down each wrong one',
  async (_name, check, right, wrong) => {
    for (const made of right) expect(await checkMade(check, made)).toBeUndefined();
    for (const made of wrong) expect(await checkMade(check, made)).toBeTypeOf('string');
  },
);

test('each color goes by the name people give it, and by no far name', () => {
  const named: [Rgb, ColorName, ColorName][] = [
    [[255, 0, 0], 'red', 'blue'],
    [[255, 153, 51], 'orange', 'green'],
    [[255, 215, 0], 'yellow', 'red'],
    [[19, 136, 8], 'green', 'yellow'],
    [[0, 0, 128], 'blue', 'orange'],
    [[135, 206, 235], 'blue', 'white'],
    [[128, 0, 128], 'purple', 'green'],
    [[255, 105, 180], 'pink', 'yellow'],
    [[139, 69, 19], 'brown', 'purple'],
    [[255, 255, 255], 'white', 'dark'],
    [[25, 25, 60], 'dark', 'white'],
  ];
  for (const [color, right, wrong] of named) {
    expect(isColor(color, right), right).toBe(true);
    expect(isColor(color, wrong), `${right} as ${wrong}`).toBe(false);
  }
});
