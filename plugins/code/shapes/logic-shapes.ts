import type { CodeShapes, SlotShape } from '../code-shape';

const TEST: SlotShape[] = [{ name: 'test', type: 'yes-no', default: false }];
const BOX_NAME: SlotShape = { name: 'name', type: 'name', default: 'box' };

function twoSlots(type: string, defaultValue: number | boolean): SlotShape[] {
  return [
    { name: 'left', type, default: defaultValue },
    { name: 'right', type, default: defaultValue },
  ];
}

/** How the logic plugin's blocks are written as code. */
export const LOGIC_SHAPES: CodeShapes = {
  'logic.start': {
    method: 'start',
    form: 'call',
    slots: [{ name: 'name', type: 'text', default: '' }],
    mouths: ['do'],
    isStart: true,
  },
  'logic.action': {
    method: 'action',
    form: 'call',
    slots: [{ name: 'name', type: 'name', default: 'action' }],
    mouths: ['do'],
    isStart: true,
  },
  'logic.do': {
    method: 'doAction',
    form: 'call',
    slots: [
      { name: 'name', type: 'name', default: 'action' },
      { name: 'inputs', type: 'anything', default: [], many: true },
    ],
    mouths: [],
  },
  'logic.repeat': {
    form: 'repeat',
    slots: [{ name: 'times', type: 'number', default: 4 }],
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
    slots: [{ name: 'seconds', type: 'number', default: 1 }],
    mouths: [],
  },
  'logic.print': {
    method: 'print',
    form: 'call',
    slots: [{ name: 'value', type: 'anything', default: 'hello' }],
    mouths: [],
  },
  'logic.set': {
    method: 'set',
    form: 'call',
    slots: [BOX_NAME, { name: 'value', type: 'anything', default: 0 }],
    mouths: [],
  },
  'logic.change-by': {
    method: 'changeBy',
    form: 'call',
    slots: [BOX_NAME, { name: 'by', type: 'fraction', default: 1 }],
    mouths: [],
  },
  'logic.get': { method: 'get', form: 'value', slots: [BOX_NAME], mouths: [] },
  'logic.number': {
    method: 'number',
    form: 'value',
    slots: [{ name: 'value', type: 'number', default: 100 }],
    mouths: [],
    isPlain: true,
  },
  'logic.text': {
    method: 'text',
    form: 'value',
    slots: [{ name: 'value', type: 'text', default: 'text' }],
    mouths: [],
    isPlain: true,
  },
  'logic.plus': { method: 'plus', form: 'value', slots: twoSlots('anything', 1), mouths: [] },
  'logic.minus': { method: 'minus', form: 'value', slots: twoSlots('fraction', 1), mouths: [] },
  'logic.times': { method: 'times', form: 'value', slots: twoSlots('fraction', 1), mouths: [] },
  'logic.divide': { method: 'divide', form: 'value', slots: twoSlots('fraction', 1), mouths: [] },
  'logic.less': { method: 'less', form: 'value', slots: twoSlots('number', 0), mouths: [] },
  'logic.more': { method: 'more', form: 'value', slots: twoSlots('number', 0), mouths: [] },
  'logic.equal': { method: 'equal', form: 'value', slots: twoSlots('anything', 0), mouths: [] },
  'logic.and': { method: 'and', form: 'value', slots: twoSlots('yes-no', false), mouths: [] },
  'logic.or': { method: 'or', form: 'value', slots: twoSlots('yes-no', false), mouths: [] },
  'logic.not': {
    method: 'not',
    form: 'value',
    slots: [{ name: 'value', type: 'yes-no', default: false }],
    mouths: [],
  },
  'logic.random': {
    method: 'random',
    form: 'value',
    slots: [
      { name: 'from', type: 'number', default: 1 },
      { name: 'to', type: 'number', default: 10 },
    ],
    mouths: [],
  },
};
