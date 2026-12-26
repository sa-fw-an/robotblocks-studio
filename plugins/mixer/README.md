# mixer plugin

The Mixer tool: a volume, Mute and Solo for each stack that makes a sound, the whole song's volume, and a level that moves while the song plays.

## The tool

- It lists each Start stack that can make a sound, itself or in an action it names. A stack that only draws is left out, and so are `when I receive` and sensor stacks.
- A stack is called by its Start's name, or "turtle 2" when it has none. Stacks with one name get their turtle's too (`stack-names.ts`). Pressing the name shows the stack's blocks.
- 100 is the sound as it is. 50 halves the wave, about 6 dB quieter, and 0 is silent. The whole song's volume scales every stack's.
- A slider being dragged is heard at once, also in a note that sounds already. Letting go saves it, in one edit step, so one undo takes the drag back (`volume-slider.tsx`). Closing the window in the middle of a drag leaves the saved volume.
- **Mute** and **Solo** are the ones in the Start block's menu: music keeps one choice for both. They are heard at once, also in a note or a sound file that sounds already.
- The level follows decibels, from -48 dB to full, after the volume and Mute (`level.ts`). It reads the sound on each screen frame, draws outside React, and stops once nothing plays or the window is closed. A minimized window reads nothing (`use-levels.ts`). With reduced motion the bar doesn't move: it is full while the stack sounds.

## Needs

- `tools`: the group of the tools list it sits in.
- `sound`: the `sound.scope` service, for the levels.
- `music`: the `music.mixer` service, which lists the stacks, keeps the volumes and plays them.
- `turtle` (optional): each stack's turtle picture.

## Services it gives

None.

## Messages it sends

None.
