import { expect, test } from 'vitest';
import { codeShapesOf } from '../../../plugins/code/code-shapes';
import { JAVASCRIPT_FORMS, methodName } from '../../../plugins/code/method-names';
import { catalog } from '../src/catalog';
import { startTestBase } from './test-base';

const base = await startTestBase(catalog.map((entry) => entry.info.name));
const blocks = base.kernel.apiFor('code').blocks;
const shapes = codeShapesOf(blocks);

// The methods the Code tool wrote before its shapes came from the blocks. Saved code still uses them.
const RELEASED_METHODS: Record<string, string> = {
  'logic.start': 'start',
  'logic.action': 'action',
  'logic.do': 'doAction',
  'logic.forever': 'forever',
  'logic.until': 'until',
  'logic.stop': 'stop',
  'logic.wait': 'wait',
  'logic.print': 'print',
  'logic.set': 'set',
  'logic.change-by': 'changeBy',
  'logic.get': 'get',
  'logic.number': 'number',
  'logic.text': 'text',
  'logic.plus': 'plus',
  'logic.minus': 'minus',
  'logic.times': 'times',
  'logic.divide': 'divide',
  'logic.less': 'less',
  'logic.more': 'more',
  'logic.equal': 'equal',
  'logic.and': 'and',
  'logic.or': 'or',
  'logic.not': 'not',
  'logic.random': 'random',
  'turtle.forward': 'forward',
  'turtle.back': 'back',
  'turtle.left': 'left',
  'turtle.right': 'right',
  'turtle.set-heading': 'setHeading',
  'turtle.set-xy': 'setXY',
  'turtle.arc': 'arc',
  'turtle.pen-up': 'penUp',
  'turtle.pen-down': 'penDown',
  'turtle.clear': 'clear',
  'turtle.set-color': 'setColor',
  'turtle.set-pen-size': 'setPenSize',
  'turtle.write': 'write',
  'turtle.x': 'x',
  'turtle.y': 'y',
  'turtle.heading': 'heading',
  'music.note': 'playNote',
  'music.pitch': 'playPitch',
  'music.rest': 'rest',
  'music.set-instrument': 'setInstrument',
  'music.set-tempo': 'setTempo',
  'drums.play-drum': 'playDrum',
};

test('no two blocks are written with the same method, so code reads back as one block', () => {
  const methods = blocks
    .list()
    .map((block) => block.name)
    .filter((fullName) => !Object.hasOwn(JAVASCRIPT_FORMS, fullName))
    .map(methodName);

  expect(methods.filter((method, index) => methods.indexOf(method) !== index)).toEqual([]);
});

test('the methods released before keep their names, so saved code still reads back', () => {
  const written = Object.keys(RELEASED_METHODS).map((fullName) => {
    const shape = shapes.byName.get(fullName);
    return [fullName, shape?.form === 'call' || shape?.form === 'value' ? shape.method : ''];
  });

  expect(Object.fromEntries(written)).toEqual(RELEASED_METHODS);
});

test('every block has a code shape but these, whose own default does not fit their slot', () => {
  const unwritten = blocks
    .list()
    .map((block) => block.name)
    .filter((fullName) => !shapes.byName.has(fullName));

  expect(unwritten).toEqual(['media.image', 'media.play-sound-file']);
});
