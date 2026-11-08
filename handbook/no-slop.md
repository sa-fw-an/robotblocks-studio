# No slop

Slop is code that works but is harder to read than it needs to be. Every person who reads this code is learning. Write the plainest thing that works.

## Names

```ts
// Don't
const nl = d2 * 4;
let flag = false;

// Do
const noteLength = beatLength * 4;
let isRunning = false;
```

Yes/no values read like questions: `isRunning`, `hasMouth`. Use the words in [words.md](words.md). Code uses American spelling: `color`.

## Numbers

```ts
// Don't
if (seconds > 60) return ctx.fail('tooLong');

// Do
const LONGEST_PAUSE_SECONDS = 60;

if (seconds > LONGEST_PAUSE_SECONDS) return ctx.fail('tooLong');
```

Define each number once, in the file that owns it.

## Return early

```ts
// Don't
function readCount(value: Value) {
  if (typeof value === 'number') {
    if (value >= 0) {
      return Math.floor(value);
    }
  }
  return 0;
}

// Do
function readCount(value: Value) {
  if (typeof value !== 'number') return 0;
  if (value < 0) return 0;
  return Math.floor(value);
}
```

No more than 3 levels of nesting.

## No wrappers

```ts
// Don't
function getStage(ctx: BlockCtx) {
  return ctx.service<StageService>('stage');
}

// Do: call it where you need it
const stage = ctx.service<StageService>('stage');
```

## No casts to quiet TypeScript

```ts
// Don't
const steps = slots.steps as number;

// Do: give the slot a type, and defineBlock knows it is a number
slots: { steps: { type: 'number', default: 100 } },
```

`as` is allowed only where outside data comes in (a file, user input), with a one-line reason. Never `any`.

## No checks the types already make

```ts
// Don't: `steps` is already a number
if (typeof steps !== 'number') return;

// Do: check only data from outside (files, user input, another plugin's data)
const data: unknown = JSON.parse(fileText);
if (!Array.isArray(data)) return { problem: 'notAProject' };
```

## Errors

```ts
// Don't
try {
  drawLine(ctx, steps);
} catch (error) {
  console.log(error);
}

// Do: let it reach the engine, which turns the block red,
// or fail on purpose with kind words
if (steps > MOST_STEPS) return ctx.fail('tooFar');
```

No empty `catch`. No `catch` that only logs. No `console.log` left behind.

## Comments

```ts
// Don't
// add 1 to count
count += 1;

// Don't
// new version, fixed by Sam

// Do: say why, when it isn't obvious
// JavaScript's % keeps the sign of a negative number, so it is added back once to land inside.
```

One line, two at most. No banners, no commented-out code, no `TODO` without an issue link. No pointers to sections or decision numbers of design notes: say the reason itself. Each function in a `services.ts` gets one doc line saying what it is for.

## Build only what is used now

```ts
// Don't
export function drawLine(ctx: BlockCtx, steps: number, options: { dashed?: boolean } = {}) { … }

// Do: add `dashed` when a block needs it
export function drawLine(ctx: BlockCtx, steps: number) { … }
```

No options, flags or layers nothing uses. No unused exports. Copying three lines is fine; make a shared function when the third real use appears.

## Small pieces

- A function does one thing and fits on one screen (aim for 40 lines or fewer).
- A file holds one idea (aim for 300 lines or fewer).
- Name a file after what it does: `wrap-into-range.ts`, not `utils.ts`, `helpers.ts` or `manager.ts`. Lint stops those names.
- Use plain data and plain functions. Use a class only when something really keeps state and behaviour together.

## Stay in your task

- Don't reformat, rename or tidy code outside your task.
- Don't add a library. Ask first, with a written reason.
- Don't name the app this project grew from. Credits live only in `NOTICE.md`.

## Done checklist

Before you say you're done:

- [ ] Could a beginner read every file you touched from top to bottom?
- [ ] Did you add anything nothing uses yet? Remove it.
- [ ] Does any comment say what the code already says? Remove it.
- [ ] Did you touch anything outside the task? Undo it.
- [ ] Did you use the words in [words.md](words.md)?
- [ ] Does the plugin's README match the code?
- [ ] Does `pnpm check` pass? Say what you ran and what it printed.
