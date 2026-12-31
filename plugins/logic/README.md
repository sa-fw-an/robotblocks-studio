# logic plugin

The programming ideas every project needs: loops, choices, actions, variables, broadcasts,
numbers, yes/no, waiting and printing. Variables, actions and broadcasts are built only on the
engine's memory, `findStacks`, `runStack` and triggers.

## Blocks

| Palette | Blocks |
|---|---|
| Flow | `repeat`, `forever`, `if`, `if-else`, `while`, `until`, `wait-until`, `switch`, `case`, `default`, `stop` |
| Action | `start`, `action`, `do`, `calc`, `input`, `return`, `when-i-receive`, `listen`, `broadcast`, `broadcast-and-wait` |
| Boxes | `set`, `get`, `change-by` |
| Number | `number`, `fraction`, `plus`, `minus`, `times`, `divide`, `mod`, `power`, `sqrt`, `abs`, `negative`, `round-down`, `round`, `round-up`, `random`, `one-of`, `distance`, `keep-between`, `blend`, `rescale`, `gcd`, `lcm`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `to-degrees`, `to-radians`, `pi`, `e` |
| Boolean | `and`, `or`, `not`, `xor`, `equal`, `not-equal`, `less`, `more`, `at-most`, `at-least`, `yes-no` |
| Extras | `wait`, `print`, `text`, `comment`, `breakpoint`, `as-fraction`, `to-letter` |

The Action palette ends with a ready `do` for each action in the project, like `do jump`, and a
ready `calc` for each action that holds a `return` (`action-templates.ts`). They follow the project
as actions are added, renamed or deleted. An action still called `action` gets none, since the plain
`do` and `calc` blocks already say that name.

`listen` takes an event and an action. From then on, each broadcast of that event runs the action,
as the turtle of the stack that listened. It also hears a broadcast sent at that same moment. A new
`listen` for the same event in the same stack takes the place of the old one.

`plus`, `minus`, `times` and `divide` keep fractions exact, so 1/3 stays 1/3. An irrational
number, like 2 to the power 1/12, stays a plain number with every digit, and maths with it is done
in plain numbers. So is an answer with too many digits for a fraction, like 1 halved 40 times. `plus`
joins words when either side isn't a number: `'pitch ' + 4` is `'pitch 4'`. Text like `"3.1"` is
words too, so `"3.1" + 4` is `"3.14"`; only fraction text like `"1/3"` adds, as that is how a
project saves a fraction.
`equal`, `not-equal` and `case` compare numbers by size and anything else as text, so 3 equals `"3"`.
Beside a number, fraction text like `"1/4"` is a number too, so it equals 0.25.
`mod` is exact for decimals too, so `0.7 mod 0.1` is 0.
`print` shows a plain number with at most 12 digits after the point, so 0.30000000000000004 prints as
0.3. The value itself keeps every digit.
An answer too big to hold, like `1e200 times 1e200`, stops the thread with "There's no answer
for that" instead of giving Infinity.

A `do` with no inputs, inside an action, passes on that action's inputs, so `input 1`
in the action it calls reads the caller's first input. A `do` with inputs, and every `calc`,
gives the action only its own inputs.

A `do` that is the last block of the action it sits in hands its call back to that action's
caller, which runs it next. So an action that ends with `do` of itself repeats forever, without
getting deeper. Only the run a `do` or `calc` started hands back: when an `on every note` or a
`run block` runs the action's stack, its last `do` calls as usual. A call made anywhere else, like
inside an `if`, goes one deeper, and more than 100
deep stops that thread with an error.

`forever`, `while` and `until` are paced: a pass of the mouth that took no run time waits one
frame (1/60 s) before the next, so a game or animation without a `wait` shows each move. `repeat`
is not paced, so a drawing made in a `repeat` still appears at once.

`round` takes a half away from zero, so 2.5 becomes 3 and -2.5 becomes -3. `sin`, `cos` and `tan`
take their angle in radians, and `asin`, `acos` and `atan` give one back in radians: π radians is
half a turn. `to-degrees` and `to-radians` turn one into the other. `asin` and `acos` turn the
block red for a number outside −1 to 1.

`random` and `keep-between` work with their two numbers either way round, so `keep-between 15`
with low 10 and high 0 still gives 10.

`random` picks a whole number between its two numbers, so 1.5 to 3.5 gives 2 or 3; with no
whole number between them, like 2.2 and 2.8, it gives the lower one. `repeat` counts only whole
passes: `repeat 2.5` runs twice, and any number below 1 runs no times.

Variable, action and broadcast names match whatever their case and spaces: the ends are trimmed
and each run of spaces inside, non-breaking ones too, counts as one. So `my  box` and
`my box` are one variable. Any name works, like
`constructor`, except `__proto__`, which `set` stops with a kind message.

`switch` runs the first `case` inside it whose value matches, or else the `default`. The `default`
must be the last block in the switch: it runs if no case above it matched, so a case below it is
never reached when it runs. `case` and `default` only work inside a `switch`.

## Needs

Nothing.

## Services it gives

- `logic` (`services.ts`): `print(ctx, text)` shows text as a `print` block would, for the
  calling block's thread. The data plugin's `show` blocks use it. `addValueText(toText)` lets a plugin
  say how its own values print, as music does for pitches. `printedText(ctx, value)` gives the words
  `print` would show for a value; media's `show` uses it.
- `logic.actions`: `renameChanges(name, newName)` renames an action and every block that names it,
  a `do` with a text block plugged in for the name too; a name worked out as the program plays can't
  be followed. `freeName(word)` gives a name no action or call uses yet (`action-names.ts`).

## Messages it sends

- `logic.printed` (`{ text, thread, block }`): the `print` block ran. `thread` is the thread's id, `block` the print block's, so the Code tool can show its line. Text shown through the `logic` service has no `block`.
- `logic.passStarted` (`{ thread, block, pass }`): a pass of a `repeat`, `forever`, `while` or
  `until` block begins. `block` is the loop block, `pass` counts from 1.
- `logic.loopEnded` (`{ thread, block }`): that loop block finished, after its last pass, a
  break or a `return` out of it (not when the run is stopped). The Live score draws its loop
  brackets from these two: everything a thread played between them, actions called in the loop
  too, played inside it.

## Triggers it reports

- `logic.broadcast` (`{ name }`): starts every `when-i-receive` stack with that name.

## Pieces

- `logic.printed` in the status bar: the last text a `print` block showed. Play clears it.

## Memory

- Thread memory: "just for this thread" variables, the inputs of each action call, and the
  `switch` blocks the thread is inside.
- Shared memory: global variables, and which stacks listen for which events. Play makes it fresh, so
  every variable goes back to its starting value.
- The Status tool can show every variable.

## Plugin data

`pluginData.logic.variables` lists the project's variables:
`{ name, startingValue, justForThisThread }`. A starting value left out is 0;
`justForThisThread` left out is `false`.

## Paste and merge

- Paste: an incoming action whose name is taken gets a new name, and the incoming blocks that call it
  follow, a text block plugged in for the name too. Variables and broadcasts with the same name are shared.
- Merge: broadcasts and variables whose names clash get a new name too, and the two variable lists
  become one.
