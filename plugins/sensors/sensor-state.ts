import type { EngineApi, PluginApi, TimeApi } from '@rbs/plugin-api';
import type { StageColor, StagePoint, StagePointerService } from '../stage/services';

/** A question an `ask` block is waiting on, shown in a dialog until it is answered. */
export type Question = { id: number; text: string };

/** What the sensors know from outside the program: the last key, and the questions asked. */
export type SensorState = {
  lastKey: string;
  // The key code block reads the key code once, then it goes back to 0.
  keyCode: number;
  questions: Question[];
  answers: Map<number, string>;
  // What this pass of a loop asked, and what the pass before it did, still to be asked again.
  asked: Question[];
  askedBefore: Question[];
  nextQuestionId: number;
  listeners: Set<() => void>;
};

/** The `sensors` service, for this plugin's own blocks: the outside world, with defaults in a headless render. */
export type SensorsService = {
  lastKey(): string;
  takeKeyCode(): number;
  pointer(): { at: StagePoint; isDown: boolean } | undefined;
  colorAt(at: StagePoint): StageColor | undefined;
  rgbAt(at: StagePoint): { red: number; green: number; blue: number } | undefined;
  ask(text: string): number;
  answerOf(questionId: number): string | undefined;
};

// A piece's view gets only the plugin's `api`, so it finds the state by it.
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
  state.asked = [];
  state.askedBefore = [];
  changed(state);
}

/** A loop begins again. Its questions stay, so a person has time to answer, and is asked only once. */
export function keepQuestions(state: SensorState): void {
  // One the last pass didn't ask again is gone from the loop.
  const isAsked = (question: Question) => state.asked.some(({ id }) => id === question.id);
  state.questions = state.questions.filter(isAsked);
  state.askedBefore = state.asked;
  state.asked = [];
  changed(state);
}

function ask(state: SensorState, text: string, isAskingNobody: boolean): number {
  const again = state.askedBefore.find((question) => question.text === text);
  if (again !== undefined && !isAskingNobody) {
    state.askedBefore = state.askedBefore.filter((question) => question !== again);
    state.asked.push(again);
    return again.id;
  }
  const id = state.nextQuestionId;
  state.nextQuestionId += 1;
  // The answer before any is 0, so a headless render's sums still work.
  if (isAskingNobody) state.answers.set(id, '0');
  else {
    state.questions = [...state.questions, { id, text }];
    state.asked.push({ id, text });
  }
  changed(state);
  return id;
}

// A headless render gets the defaults: no key, no pointer, and the answer 0 at once.
// Asked at each use, so a render never changes what a live run reads.
function makeService(
  state: SensorState,
  pointer: StagePointerService,
  engine: Pick<EngineApi, 'isRendering'>,
  time: Pick<TimeApi, 'isSkipped'>,
): SensorsService {
  return {
    lastKey: () => (engine.isRendering() ? '' : state.lastKey),
    takeKeyCode: () => {
      if (engine.isRendering()) return 0;
      const { keyCode } = state;
      state.keyCode = 0;
      return keyCode;
    },
    pointer: () => (engine.isRendering() ? undefined : pointer.read()),
    colorAt: (at) => (engine.isRendering() ? undefined : pointer.colorAt(at)),
    rgbAt: (at) => (engine.isRendering() ? undefined : pointer.rgbAt(at)),
    // A run that starts partway asks nothing on the way there.
    ask: (text) => ask(state, text, engine.isRendering() || time.isSkipped()),
    answerOf: (questionId) => state.answers.get(questionId),
  };
}

/** Makes the sensors' state and gives the `sensors` service. Call it once, in `start`. */
export function startSensorState(api: PluginApi): SensorState {
  const state: SensorState = {
    lastKey: '',
    keyCode: 0,
    questions: [],
    answers: new Map(),
    asked: [],
    askedBefore: [],
    nextQuestionId: 1,
    listeners: new Set(),
  };
  states.set(api, state);
  const pointer = api.services.get<StagePointerService>('stage.pointer');
  api.services.provide('sensors', makeService(state, pointer, api.engine, api.time));
  return state;
}
