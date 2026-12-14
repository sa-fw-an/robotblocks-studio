import type { CodeShapes, SlotShape } from '../code-shape';

const STEPS: SlotShape[] = [{ name: 'steps', type: 'number', default: 100 }];

function degrees(defaultValue: number): SlotShape[] {
  return [{ name: 'degrees', type: 'number', default: defaultValue }];
}

/** How the turtle plugin's blocks are written as code. */
export const TURTLE_SHAPES: CodeShapes = {
  'turtle.forward': { method: 'forward', form: 'call', slots: STEPS, mouths: [] },
  'turtle.back': { method: 'back', form: 'call', slots: STEPS, mouths: [] },
  'turtle.left': { method: 'left', form: 'call', slots: degrees(90), mouths: [] },
  'turtle.right': { method: 'right', form: 'call', slots: degrees(90), mouths: [] },
  'turtle.set-heading': { method: 'setHeading', form: 'call', slots: degrees(0), mouths: [] },
  'turtle.set-xy': {
    method: 'setXY',
    form: 'call',
    slots: [
      { name: 'x', type: 'number', default: 0 },
      { name: 'y', type: 'number', default: 0 },
    ],
    mouths: [],
  },
  'turtle.arc': {
    method: 'arc',
    form: 'call',
    slots: [
      { name: 'angle', type: 'number', default: 90 },
      { name: 'radius', type: 'number', default: 100 },
    ],
    mouths: [],
  },
  'turtle.pen-up': { method: 'penUp', form: 'call', slots: [], mouths: [] },
  'turtle.pen-down': { method: 'penDown', form: 'call', slots: [], mouths: [] },
  'turtle.clear': { method: 'clear', form: 'call', slots: [], mouths: [] },
  'turtle.set-color': {
    method: 'setColor',
    form: 'call',
    slots: [{ name: 'color', type: 'stage.color', default: 0 }],
    mouths: [],
  },
  'turtle.set-pen-size': {
    method: 'setPenSize',
    form: 'call',
    slots: [{ name: 'size', type: 'number', default: 5 }],
    mouths: [],
  },
  'turtle.write': {
    method: 'write',
    form: 'call',
    slots: [
      { name: 'text', type: 'text', default: 'hello' },
      { name: 'size', type: 'number', default: 24 },
    ],
    mouths: [],
  },
  'turtle.x': { method: 'x', form: 'value', slots: [], mouths: [] },
  'turtle.y': { method: 'y', form: 'value', slots: [], mouths: [] },
  'turtle.heading': { method: 'heading', form: 'value', slots: [], mouths: [] },
};
