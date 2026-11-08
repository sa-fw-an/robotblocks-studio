# Plugin README template

Every plugin has a `README.md`. It tells the next person what the plugin adds and how it talks to others. Keep it under 150 lines: lint checks this.

Copy this and fill it in. Leave out a section only if the plugin has none of it; for **Needs**, **Services it gives** and **Messages it sends**, write "None." instead.

````markdown
# wiggle plugin

What the plugin adds, in one or two plain sentences.

## Blocks

| Palette | Blocks |
|---|---|
| Wiggle (`wiggle`) | `double` (Value): twice its number. `pause` (Command): waits up to 60 seconds. |

## How it works

Short notes a reader needs and can't see from the code at a glance: what it remembers, when it
books things, what happens on Stop. Name the file that does each part, like (`wiggle-counts.ts`).

## Settings

- `wiggle.speed` (user, number, default 1): how fast a wiggle plays.

## Needs

- `stage`: to draw the wiggle.

## Services it gives

- `wiggle`: `countOf(stack)` gives how often a stack has wiggled in this run.

## Messages it sends

- `wiggle.paused` `{ seconds }`: a pause block started waiting.
````

## Rules

- Say what **is**, in the present tense. No plans, no history.
- Use the words in [words.md](words.md).
- When you change the plugin, change its README in the same commit.
