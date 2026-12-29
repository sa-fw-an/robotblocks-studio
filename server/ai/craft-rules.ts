import type { IsOn } from './code-rules.ts';

// How to make music worth hearing and pictures worth looking at, for a model with room to read it. Small
// models copy what they are shown, so the example is a whole song, not a few notes.
const MUSIC_CRAFT = `HOW TO MAKE MUSIC GOOD
- Count bars. In 4/4 the note values in one bar add up to 1; in 3/4 to 3/4. In an action with notes, write // bar 1, // bar 2 and so on before each bar, and add the bar up before you go on. The app takes these marks out. Every part that plays together lasts the same number of bars, so repeat a short part until it ends with the longest.
- Unless they ask for something short, write 16 bars or more, from at least two sections that differ, like a verse and a chorus. Each section has a melody of 4 bars or more with every bar different.
- First choose a chord for each bar, like G, Em, C, D. The bass plays that chord's first note on beat 1. The melody uses that chord's notes on beats 1 and 3, and steps between them.
- A melody mixes note values, like 1/8, 1/4, 3/8 and 1/2, has a rest or two, moves mostly by step, and ends each section on a long note. Going up and down one chord, or the same note value all the way, is an exercise, not a melody.
- A drum bar in 4/4 is eight 1/8 notes: hi-hat on nearly all, kick on beats 1 and 3, snare on 2 and 4. Drums at the same moment go in the same note block.
- Put the bass and the drums inside set volume, at about 30 to 40, so the melody (50) is heard over them.
- Fit the style. Lofi: 70 to 85 beats a minute, minor, seventh notes, soft drums with a late extra kick. Waltz: 3/4, bass on beat 1 and two soft chords. Dance: 120 or more, kick on every beat.`;

const PICTURE_CRAFT = `HOW TO MAKE PICTURES GOOD
- One picture is ONE start stack: stacks run at the same time, so shapes from two of them cover each other in any order.
- Cover the stage: set the background, then, when the place has one, a ground, sea or hills 1200 wide that starts at the bottom, (-600, -450). Things stand on it, so their feet are a little below its top edge. The main thing is 300 to 500 tall, not a small shape in the middle.
- Draw from back to front, since later shapes cover earlier ones. Give the main thing three or more details of its own, like windows, a chimney and a path for a house, in colours that differ from what is behind them. Keep a sun or a moon in a top corner, like (400, 300), with nothing over it.
- Parts that touch share a corner or an edge, so work each one out from the last. With the roof in the code language's rules, a house is:
    its wall, 400 wide and 250 high: bottom left corner (-200, -250), so its top is -250 + 250 = 0, where the roof starts.
    its door, 80 wide and 150 high, on the same ground as the wall: bottom left corner (-40, -250).
- Repeat a set number of times, never forever, so the picture is finished.
- Many small things, like stars, rain or flowers: one shape inside a repeat of 20 or more, each at a random place: await mouse.setXY(mouse.random(-580, 580), mouse.random(0, 430)); Make them big enough to see, like arc(360, mouse.random(3, 8)) for a star.
- A crescent moon is a circle in the moon's colour, then the same circle moved 40 to the right in the sky's colour. Draw it after the stars, so none shows through.
- When music plays too, the picture gets its own start stack.`;

// The last look at a song, after the other checks: a model forgets how long one is by the time it writes it.
const SONG_CHECK = `When they ask for a song, a tune or a beat to listen to, and not for something short: it lasts 16 bars or more, counting repeats, from two sections or more that differ. Its melody has 5 pitches or more and 3 note values or more. One bar or one chord repeated is not a song.`;

// A song as the app writes it, to show how actions, sections, a bass and drums fit together.
const SONG_EXAMPLE = `A WHOLE SONG, 16 bars, to show how the parts fit together. Never copy its notes: write your own tune, in a key, speed and rhythm that fit the wish.
\`\`\`js
async function stack1(mouse) {
  await mouse.start('', async () => {
    await mouse.masterTempo(96, '1/4');
    await mouse.setInstrument('sound.piano', async () => {
      for (let i = 0; i < 2; i++) {
        await mouse.doAction('verse', []);
        await mouse.doAction('chorus', []);
      }
    });
  });
}

async function stack2(mouse) {
  await mouse.start('', async () => {
    await mouse.setVolume(35, async () => {
      await mouse.setInstrument('sound.cello', async () => {
        for (let i = 0; i < 2; i++) {
          await mouse.doAction('verse bass', []);
          await mouse.doAction('chorus bass', []);
        }
      });
    });
  });
}

async function stack3(mouse) {
  await mouse.start('', async () => {
    await mouse.setVolume(30, async () => {
      for (let i = 0; i < 16; i++) {
        await mouse.doAction('beat', []);
      }
    });
  });
}

async function stack4(mouse) {
  await mouse.action('verse', async () => {
    // bar 1
    await mouse.playNote('1/8', async () => { await mouse.rest(); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'G', octave: 4 }); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'A', octave: 4 }); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'B', octave: 4 }); });
    await mouse.playNote('3/8', async () => { await mouse.playPitch({ name: 'D', octave: 5 }); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'B', octave: 4 }); });
    // bar 2
    await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'G', octave: 4 }); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'E', octave: 4 }); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'G', octave: 4 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'A', octave: 4 }); });
    // bar 3
    await mouse.playNote('1/8', async () => { await mouse.rest(); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'G', octave: 4 }); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'A', octave: 4 }); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'B', octave: 4 }); });
    await mouse.playNote('3/8', async () => { await mouse.playPitch({ name: 'C', octave: 5 }); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'B', octave: 4 }); });
    // bar 4
    await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'A', octave: 4 }); });
    await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'F#', octave: 4 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'D', octave: 4 }); });
  });
}

async function stack5(mouse) {
  await mouse.action('chorus', async () => {
    // bar 1
    await mouse.playNote('3/8', async () => { await mouse.playPitch({ name: 'E', octave: 5 }); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'D', octave: 5 }); });
    await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'C', octave: 5 }); });
    await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'E', octave: 5 }); });
    // bar 2
    await mouse.playNote('3/8', async () => { await mouse.playPitch({ name: 'D', octave: 5 }); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'A', octave: 4 }); });
    await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'F#', octave: 4 }); });
    await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'A', octave: 4 }); });
    // bar 3
    await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'B', octave: 4 }); });
    await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'D', octave: 5 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'G', octave: 5 }); });
    // bar 4
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'E', octave: 5 }); });
    await mouse.playNote('1/8', async () => { await mouse.playPitch({ name: 'D', octave: 5 }); });
    await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'B', octave: 4 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'G', octave: 4 }); });
  });
}

async function stack6(mouse) {
  await mouse.action('verse bass', async () => {
    // bar 1
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'G', octave: 3 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'D', octave: 3 }); });
    // bar 2
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'E', octave: 3 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'B', octave: 3 }); });
    // bar 3
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'C', octave: 3 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'G', octave: 3 }); });
    // bar 4
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'D', octave: 3 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'A', octave: 3 }); });
  });
}

async function stack7(mouse) {
  await mouse.action('chorus bass', async () => {
    // bar 1
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'C', octave: 3 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'G', octave: 3 }); });
    // bar 2
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'D', octave: 3 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'A', octave: 3 }); });
    // bar 3
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'E', octave: 3 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'B', octave: 3 }); });
    // bar 4
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'G', octave: 3 }); });
    await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'D', octave: 3 }); });
  });
}

async function stack8(mouse) {
  await mouse.action('beat', async () => {
    // bar 1
    await mouse.playNote('1/8', async () => { await mouse.playDrum('kick'); await mouse.playDrum('hi-hat'); });
    await mouse.playNote('1/8', async () => { await mouse.playDrum('hi-hat'); });
    await mouse.playNote('1/8', async () => { await mouse.playDrum('snare'); await mouse.playDrum('hi-hat'); });
    await mouse.playNote('1/8', async () => { await mouse.playDrum('hi-hat'); });
    await mouse.playNote('1/8', async () => { await mouse.playDrum('kick'); await mouse.playDrum('hi-hat'); });
    await mouse.playNote('1/8', async () => { await mouse.playDrum('kick'); });
    await mouse.playNote('1/8', async () => { await mouse.playDrum('snare'); await mouse.playDrum('hi-hat'); });
    await mouse.playNote('1/8', async () => { await mouse.playDrum('open-hi-hat'); });
  });
}
\`\`\``;

/** How to make things well, for a request with room for it, with only what the plugins that are on can make. */
export function craftRules(isOn: IsOn): string {
  const parts = [isOn('music') ? MUSIC_CRAFT : '', isOn('turtle') ? PICTURE_CRAFT : ''];
  return parts.filter((part) => part !== '').join('\n\n');
}

/** A whole song to learn from, when its drums can play. */
export function songExample(isOn: IsOn): string {
  return isOn('music') && isOn('drums') ? SONG_EXAMPLE : '';
}

/** What a song must have, to check last. */
export function songCheck(isOn: IsOn): string {
  return isOn('music') ? SONG_CHECK : '';
}
