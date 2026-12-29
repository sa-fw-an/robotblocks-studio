import type { AskGroup } from '../ask-types';
import { both, either } from '../checks/any-check';
import { isRealTune, playsNotes } from '../checks/music-checks';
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
} from '../checks/picture-checks';

/** Pictures: the shapes, colours and places that were asked for, big enough to see. */
export const PICTURES: AskGroup = {
  name: 'pictures',
  asks: [
    {
      words: 'draw a house with a red roof, two windows and a door',
      checks: [drawsColors('red'), drawsShapes(5), drawsPolygons(4, 4), fillsStage(300, 300)],
    },
    {
      words: 'night sky w stars n a moon',
      checks: [drawsColors('dark'), drawsShapes(12), drawsCircles(1), fillsStage(800, 300)],
    },
    {
      words: 'red hexagon',
      checks: [drawsPolygons(6, 1, 'red'), fillsStage(80, 80)],
    },
    {
      words: 'the flag of india with the wheel in the middle',
      checks: [stacksColors('orange', 'white', 'green'), drawsColors('blue'), fillsStage(400, 250)],
    },
    {
      words: 'dibuja un arcoíris grande con sol y nubes',
      checks: [
        drawsColors('red', 'orange', 'yellow', 'green', 'blue', 'purple'),
        drawsShapes(9),
        fillsStage(600, 300),
      ],
    },
    {
      words: '10 circles in a row, evry one bigger than the last',
      checks: [drawsCircles(10), drawsGrowingCircles],
    },
    {
      words: 'a snowman wearing a black hat, orange nose!!',
      checks: [drawsColors('white', 'dark', 'orange'), drawsCircles(2), fillsStage(150, 300)],
    },
    {
      words: 'make a spiral that changes color as it goes',
      checks: [usesColors(5), fillsStage(200, 200)],
    },
    {
      words: 'एक फूल बनाओ, लाल पंखुड़ियाँ और हरा तना',
      checks: [drawsColors('red', 'green'), drawsShapes(5), fillsStage(150, 250)],
    },
    {
      words: 'ارسم مثلثًا أزرق كبيرًا وداخله دائرة صفراء',
      checks: [
        drawsPolygons(3, 1, 'blue'),
        drawsCircleInside('blue', 'yellow'),
        fillsStage(200, 170),
      ],
    },
    {
      words: 'write my name ZOYA really big in the center, purple',
      checks: [
        drawsColors('purple'),
        either(writes(/zoya/i), both(drawsShapes(4), fillsStage(400, 100))),
      ],
    },
    {
      words: 'chess board 8x8',
      checks: [drawsPolygons(4, 32), fillsStage(300, 300)],
    },
    {
      words: 'draw a tree and play a calm tune while its drawing',
      checks: [
        drawsColors('green', 'brown'),
        drawsShapes(2),
        isRealTune,
        playsNotes(8),
        drawsWhileItPlays,
      ],
    },
    {
      words: 'a square inside a circle inside a square, no filling just lines',
      checks: [drawsPolygons(4, 2), drawsCircles(1), fillsNothing],
    },
  ],
};
