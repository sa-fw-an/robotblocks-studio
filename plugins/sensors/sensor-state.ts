import type { PluginApi } from '@rbs/plugin-api';
import type { StageColor, StagePoint, StagePointerService } from '../stage/services';

/** A question an `ask` block is waiting on, shown in the status bar until it is answered. */
export type Question = { id: number; text: string };

/** What the sensors know from outside the program: the last key, and the questions asked. */
export type SensorState = {
  // A headless run gets the defaults: no key, no pointer, and the answer 0 at once (07 §13.2).
  isHeadless: boolean;
  lastKey: string;
  // v3's keyboard block reads the key code once, then it goes back to 0.
  keyCode: number;
  questions: Question[];
  answers: Map<number, string>;
  nextQuestionId: number;
  listeners: Set<() => void>;
};

/** The `sensors` service, for this plugin's own blocks: the outside world, with defaults in a headless run. */
export type SensorsService = {
  lastKey(): string;
  takeKeyCode(): number;
  pointer(): { at: StagePoint; isDown: boolean } | undefined;
  colorAt(at: StagePoint): StageColor | undefined;
  ask(text: string): number;
  answerOf(questionId: number): string | undefined;
};

// A piece's view gets only the plugin's `api`, so it finds the state by it (09 §3.1).
const states = new WeakMap<PluginApi, SensorState>();

export function findSensorState(api: PluginApi): SensorState {
  const state = states.get(api);
  if (state === undefined) throw new Error('The sensors plugin has not started');
  return state;
}

function changed(state: SensorState): void {
  for (const listener of state.listeners) listener();
}

/** Calls `listener` whenever the questions change. Gives back a function that stops it. */
export function listenToQuestions(state: SensorState, listener: () => void): () => void {
  state.listeners.add(listener);
  return () => {
    state.listeners.delete(listener);
  };
}

/** The question to show now: the oldest one still waiting. */
export function firstQuestion(state: SensorState): Question | undefined {
  return state.questions[0];
}

export function answerQuestion(state: SensorState, questionId: number, answer: string): void {
  state.questions = state.questions.filter((question) => question.id !== questionId);
  state.answers.set(questionId, answer);
  changed(state);
}

/** Stop: the waiting threads have ended, so their questions go too. */
export function dropQuestions(state: SensorState): void {
  state.questions = [];
  state.answers.clear();
  changed(state);
}

function ask(state: SensorState, text: string): number {
  const id = state.nextQuestionId;
  state.nextQuestionId += 1;
  // v3's answer before any is 0, so a headless run's sums still work.
  if (state.isHeadless) state.answers.set(id, '0');
  else state.questions = [...state.questions, { id, text }];
  changed(state);
  return id;
}

function makeService(state: SensorState, pointer: StagePointerService): SensorsService {
  return {
    lastKey: () => (state.isHeadless ? '' : state.lastKey),
    takeKeyCode: () => {
      const keyCode = state.isHeadless ? 0 : state.keyCode;
      state.keyCode = 0;
      return keyCode;
    },
    pointer: () => (state.isHeadless ? undefined : pointer.read()),
    colorAt: (at) => (state.isHeadless ? undefined : pointer.colorAt(at)),
    ask: (text) => ask(state, text),
    answerOf: (questionId) => state.answers.get(questionId),
  };
}

/** Makes the sensors' state and gives the `sensors` service. Call it once, in `start`. */
export function startSensorState(api: PluginApi): SensorState {
  const state: SensorState = {
    isHeadless: false,
    lastKey: '',
    keyCode: 0,
    questions: [],
    answers: new Map(),
    nextQuestionId: 1,
    listeners: new Set(),
  };
  states.set(api, state);
  const pointer = api.services.get<StagePointerService>('stage.pointer');
  api.services.provide('sensors', makeService(state, pointer));
  return state;
}
