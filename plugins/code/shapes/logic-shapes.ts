import type { CodeShapes, SlotShape } from '../code-shape';

const TEST: SlotShape[] = [{ name: 'test', default: false }];
const BOX_NAME: SlotShape = { name: 'name', default: 'box' };

function twoSlots(defaultValue: number | boolean): SlotShape[] {
  return [
    { name: 'left', default: defaultValue },
    { name: 'right', default: defaultValue },
  ];
}

/** How the logic plugin's blocks are written as code. */
export const LOGIC_SHAPES: CodeShapes = {
  'logic.start': {
    method: 'start',
    form: 'call',
    slots: [{ name: 'name', default: '' }],
    mouths: ['do'],
    isStart: true,
  },
  'logic.action': {
    method: 'action',
    form: 'call',
    slots: [{ name: 'name', default: 'action' }],
    mouths: ['do'],
    isStart: true,
  },
  'logic.do': {
    method: 'doAction',
    form: 'call',
    slots: [
      { name: 'name', default: 'action' },
      { name: 'inputs', default: [] },
    ],
    mouths: [],
  },
  'logic.repeat': {
    form: 'repeat',
    slots: [{ name: 'times', default: 4 }],
    mouths: ['do'],
  },
  'logic.forever': { method: 'forever', form: 'call', slots: [], mouths: ['do'], isEnd: true },
  'logic.if': { form: 'if', slots: TEST, mouths: ['do'] },
  'logic.if-else': { form: 'if-else', slots: TEST, mouths: ['then', 'else'] },
  'logic.while': { form: 'while', slots: TEST, mouths: ['do'] },
  'logic.until': { method: 'until', form: 'call', slots: TEST, mouths: ['do'] },
  'logic.stop': { method: 'stop', form: 'call', slots: [], mouths: [], isEnd: true },
  'logic.wait': {
    method: 'wait',
    form: 'call',
    slots: [{ name: 'seconds', default: 1 }],
    mouths: [],
  },
  'logic.print': {
    method: 'print',
    form: 'call',
    slots: [{ name: 'value', default: 'hello' }],
    mouths: [],
  },
  'logic.set': {
    method: 'set',
    form: 'call',
    slots: [BOX_NAME, { name: 'value', default: 0 }],
    mouths: [],
  },
  'logic.change-by': {
    method: 'changeBy',
    form: 'call',
    slots: [BOX_NAME, { name: 'by', default: 1 }],
    mouths: [],
  },
  'logic.get': { method: 'get', form: 'value', slots: [BOX_NAME], mouths: [] },
  'logic.number': {
    method: 'number',
    form: 'value',
    slots: [{ name: 'value', default: 100 }],
    mouths: [],
  },
  'logic.text': {
    method: 'text',
    form: 'value',
    slots: [{ name: 'value', default: 'text' }],
    mouths: [],
  },
  'logic.plus': { method: 'plus', form: 'value', slots: twoSlots(1), mouths: [] },
  'logic.minus': { method: 'minus', form: 'value', slots: twoSlots(1), mouths: [] },
  'logic.times': { method: 'times', form: 'value', slots: twoSlots(1), mouths: [] },
  'logic.divide': { method: 'divide', form: 'value', slots: twoSlots(1), mouths: [] },
  'logic.less': { method: 'less', form: 'value', slots: twoSlots(0), mouths: [] },
  'logic.more': { method: 'more', form: 'value', slots: twoSlots(0), mouths: [] },
  'logic.equal': { method: 'equal', form: 'value', slots: twoSlots(0), mouths: [] },
  'logic.and': { method: 'and', form: 'value', slots: twoSlots(false), mouths: [] },
  'logic.or': { method: 'or', form: 'value', slots: twoSlots(false), mouths: [] },
  'logic.not': {
    method: 'not',
    form: 'value',
    slots: [{ name: 'value', default: false }],
    mouths: [],
  },
  'logic.random': {
    method: 'random',
    form: 'value',
    slots: [
      { name: 'from', default: 1 },
      { name: 'to', default: 10 },
    ],
    mouths: [],
  },
};
