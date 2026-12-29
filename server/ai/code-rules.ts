/** Whether a plugin is on, by name. */
export type IsOn = (plugin: string) => boolean;

const LANGUAGE = `THE CODE LANGUAGE
The app turns this code into blocks. It looks like JavaScript, but ONLY the forms below can be read. Never write const, let (except in for), var or = . Write every number out, like 600 or 100. A number that changes, to count or to grow, goes in a box: await mouse.set('size', 20); before the loop, mouse.get('size') as the value, and await mouse.changeBy('size', 10); in the loop. No functions of your own, no arrow functions except a block's mouth, no double quotes.
- A program is one or more stacks. Each stack is one function: async function stack1(mouse) { … }. Name them stack1, stack2, and so on.
- A stack that runs when Play is pressed holds exactly one start block and nothing else: await mouse.start('', async () => { … }); A block that waits for something is a stack of its own too: async function stack2(mouse) { await mouse.whenClicked(async () => { … }); }
- All start stacks run at the same time when Play is pressed. So a tune, a bass, drums and a picture are four start stacks: inside one stack they would come one after another.
- Repeat is for (let i = 0; i < 4; i++) { … } (use j and k for loops inside loops). The counter only counts: i is never a value. Also if (…) { … }, if (…) { … } else { … } and while (…) { … }.
- An action, blocks with a name to run again, is its own stack, with no start block: async function stack2(mouse) { await mouse.action('verse', async () => { … }); } and await mouse.doAction('verse', []); runs it, always with the [].
- Values: numbers like 100 or -50, text in single quotes like 'hello', true and false, and the signs + - * / % < > <= >= === !== && || !.
- A comment line // like this becomes a comment block. Write only a few.`;

const MUSIC = `MUSIC
- A note: await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'G', octave: 4 }); });
  The first value is how long the note lasts, as a fraction of a whole note: '1' whole, '1/2' half, '1/4' quarter, '1/8' eighth, '1/16'; a dotted quarter is '3/8', a dotted half '3/4'.
  A pitch name is a letter C D E F G A B, with # for sharp or b for flat, like 'F#' or 'Bb'. Middle C is { name: 'C', octave: 4 }.
- A rest: await mouse.playNote('1/4', async () => { await mouse.rest(); });
- Tempo, in quarter notes a minute: await mouse.setTempo(100, '1/4'); at the start of the stack.
- An instrument for the notes in its mouth: await mouse.setInstrument('sound.piano', async () => { … });
  Instruments: sound.piano, sound.violin, sound.cello, sound.flute, sound.clarinet, sound.saxophone, sound.trumpet, sound.guitar, sound.acoustic-guitar, sound.sitar, sound.harmonium, sound.xylophone, sound.electronic-synth.
- A well known song, like a national anthem or a nursery rhyme, must be its REAL melody, note by note, with its rhythm: write the whole song, or at least its first full verse (30 notes or more), never a few made-up notes. When the learner gives the notes, in letters, solfa (do re mi) or sargam (Sa Re Ga Ma Pa Dha Ni are C D E F G A B), use exactly those. Never ask for the notes instead of writing the program. If you are not sure of every note, say so in one sentence before the code, and invite the learner to paste them.`;

const DRUMS = `- A drum: await mouse.playNote('1/4', async () => { await mouse.playDrum('kick'); }); Drums: kick, snare, hi-hat, open-hi-hat, tom, floor-tom, crash, clap, cow-bell, darbuka-drum, taiko, gong.`;

const DRAWING = `DRAWING (the turtle)
- Plan a picture before you write it: work out the corners of every shape, so shapes that touch share an edge, with no gap and no overlap, and work out the centre of every circle.
- The stage is 1200 wide and 900 high. (0, 0) is the middle; x goes right, y goes up. The turtle starts in the middle, facing up, with its pen down.
- await mouse.forward(100); back(100); right(90) turns clockwise; left(90); setHeading(90) faces right (0 is up).
- Move without drawing: await mouse.penUp(); await mouse.setXY(-300, 200); await mouse.penDown();
- Colour: await mouse.setColor('#RRGGBB'); takes a web colour: six hex digits for red, green and blue, as in CSS. Use a web colour for every real colour, like a flag's or a fruit's. A number is only a rough hue (0 red, 10 orange, 20 yellow, 40 green, 70 blue, 90 purple), with no white or black. Pen width: await mouse.setPenSize(5);
- A filled shape: set the colour, then draw its outline inside await mouse.fill(async () => { … }); and it is filled with that colour.
  A filled rectangle 600 wide and 100 high whose BOTTOM left corner is (-300, 50) (a flag stripe, a wall, a door): start there, face up, and go up its height first.
    await mouse.penUp(); await mouse.setXY(-300, 50); await mouse.setHeading(0); await mouse.penDown();
    await mouse.fill(async () => {
      for (let i = 0; i < 2; i++) {
        await mouse.forward(100); await mouse.right(90); await mouse.forward(600); await mouse.right(90);
      }
    });
  The next stripe down starts at (-300, -50), the one after at (-300, -150).
- A roof: a triangle 400 wide and 200 high, pointing up, its flat side on the wall's top edge, from (-200, 0) to (200, 0). It starts at the left end, facing up and right:
    await mouse.penUp(); await mouse.setXY(-200, 0); await mouse.setHeading(45); await mouse.penDown();
    await mouse.fill(async () => { await mouse.forward(283); await mouse.right(90); await mouse.forward(283); });
- A circle never starts at its centre. For a circle of radius 50 around the point (0, 0), start at (-50, 0), 50 to the LEFT of the centre, facing up, because arc turns right as it moves:
    await mouse.penUp(); await mouse.setXY(-50, 0); await mouse.setHeading(0); await mouse.penDown(); await mouse.arc(360, 50);
- Spokes from a centre: in a loop, await mouse.forward(50); await mouse.back(50); await mouse.right(15);
- Background: await mouse.setBackground('#RRGGBB');, a web colour too.`;

const WHOLE_PROGRAM = `A WHOLE PROGRAM, for example: a short tune and a red square (hue 0) drawn at the same time.
\`\`\`js
async function stack1(mouse) {
  await mouse.start('', async () => {
    await mouse.setTempo(100, '1/4');
    await mouse.setInstrument('sound.piano', async () => {
      await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'C', octave: 4 }); });
      await mouse.playNote('1/4', async () => { await mouse.playPitch({ name: 'E', octave: 4 }); });
      await mouse.playNote('1/2', async () => { await mouse.playPitch({ name: 'G', octave: 4 }); });
    });
  });
}

async function stack2(mouse) {
  await mouse.start('', async () => {
    await mouse.penUp();
    await mouse.setXY(-100, -100);
    await mouse.setHeading(0);
    await mouse.penDown();
    await mouse.setColor(0);
    await mouse.fill(async () => {
      for (let i = 0; i < 4; i++) {
        await mouse.forward(200);
        await mouse.right(90);
      }
    });
  });
}
\`\`\``;

/** How the app's code language is written, for a model that writes programs in it, with recipes only for the plugins
 * that are on: a model follows a recipe it sees, even when told that its blocks are off. */
export function codeRules(isOn: IsOn): string {
  const parts = [
    LANGUAGE,
    isOn('music') ? MUSIC : '',
    isOn('drums') ? DRUMS : '',
    isOn('turtle') ? DRAWING : '',
    isOn('music') && isOn('turtle') ? WHOLE_PROGRAM : '',
  ];
  return parts.filter((part) => part !== '').join('\n\n');
}

/** Says how to read the list of every block the app sends. */
export const GUIDE_INTRO = `THE LIST OF BLOCKS, in the first message, is all the blocks in this app, by plugin. Each is written method(slots), with {mouth} where its blocks go as async () => { … }. A slot that is not a number shows an example value, like value='1/4'.
A call is a line of its own: print(value) is written await mouse.print('hello');
A value goes in another block's slot, with no await: random(from, to) is written mouse.random(1, 10)
A slot with choices lists them with |: use one of them.
After // comes the block's label, as the app shows it, and what the block does. Never write it in a program.`;

const CHECK = `Before you answer with a program, check it:
- Every stack is one async function holding one start block, action or block that waits, like whenClicked, never one inside another. Use only blocks from the list, or, with no list, from these rules.
- No const, let or variables, and i is never in a value or a test: use a box, or a fixed step like right(15).
- A song has every one of its notes written out: never a comment like "add more notes here".
- Every line ends with ); and every { has its }.`;

const PICTURE_CHECK = `- Every shape starts with the same four calls: penUp, setXY, setHeading, penDown. Without setHeading it comes out turned.
- A picture is drawn by ONE start stack, back to front: sky, ground, then the things on it. Two stacks would draw over each other.
- In a picture, y goes UP: a roof has a bigger y than its wall, and the ground the smallest. Follow each shape's corners from its start, and check that parts that belong together touch.`;

/** The last check a model reads, after the list of blocks, so it is the freshest in its mind. */
export function codeCheck(isOn: IsOn): string {
  return isOn('turtle') ? `${CHECK}\n${PICTURE_CHECK}` : CHECK;
}
