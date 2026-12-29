import type { AskGroup } from '../ask-types';
import { either } from '../checks/any-check';
import { hasBlock, onEvent, runsBlock, runsOnly } from '../checks/block-checks';
import {
  changesVolume,
  isRealTune,
  playsArpeggios,
  playsChords,
  playsDrums,
  playsInstrument,
  playsNotes,
  playsTriplets,
  playsTwoTunings,
} from '../checks/music-checks';
import { drawsCircles, drawsShapes, writes } from '../checks/picture-checks';
import { neverSays, says } from '../checks/word-checks';

/** Wishes that need one special block, from many plugins. */
export const BLOCKS: AskGroup = {
  name: 'special blocks',
  asks: [
    {
      words: 'when i press the space key play a drum',
      checks: [
        either(
          onEvent(['sensors.when-key-pressed'], playsDrums(1), /space|^ $/i),
          runsBlock('sensors.key', 'sensors.key-code'),
        ),
        hasBlock('drums.play-drum', 'drums.set-drum', 'drums.play-effect'),
      ],
    },
    {
      words: 'click on the turtle -> it plays a chord',
      checks: [onEvent(['sensors.when-turtle-clicked', 'sensors.when-clicked'], playsChords(3, 1))],
    },
    {
      words: 'make a circle that gets bigger when I shout in the mic',
      checks: [runsBlock('mic.loudness'), runsBlock('turtle.arc')],
    },
    {
      words: 'show me the name of the note I sing, live',
      checks: [
        runsBlock('mic.pitch-heard'),
        runsBlock('logic.print', 'media.show', 'turtle.write'),
      ],
    },
    {
      words: 'ask my name and then say hello to me out loud',
      checks: [hasBlock('sensors.ask'), hasBlock('sensors.answer'), hasBlock('media.speak')],
    },
    {
      words: 'the turtle should follow my mouse and leave a colored line',
      checks: [
        runsBlock('sensors.mouse-x'),
        runsBlock('sensors.mouse-y'),
        runsBlock('logic.forever', 'logic.while', 'logic.until', 'logic.repeat'),
      ],
    },
    {
      words: 'a melody that gets louder little by little',
      checks: [isRealTune, changesVolume(1)],
    },
    {
      words: 'put vibrato on a violin tune',
      checks: [runsBlock('music.vibrato'), playsNotes(4)],
    },
    {
      words: 'short choppy notes (staccato) up the C scale and smooth ones (slur) coming down',
      checks: [runsBlock('music.staccato'), runsBlock('music.slur', 'music.tie'), playsNotes(14)],
    },
    {
      words: 'triplets!! 3 notes in the time of 2, a few times',
      checks: [
        either(runsBlock('music.simple-tuplet', 'music.tuplet'), playsTriplets),
        playsNotes(6),
      ],
    },
    {
      words: 'arpeggio of a C major chord then F then G',
      checks: [playsNotes(9), playsArpeggios('C E G', 'F A C', 'G B D')],
    },
    {
      words: 'make the turtle dance: a step on every kick drum, a turn on every snare',
      checks: [
        playsDrums(4, /kick/),
        playsDrums(4, /snare/),
        either(
          onEvent(['dance.when-drum-plays'], runsBlock('turtle.forward', 'turtle.back'), /kick/),
          runsBlock('turtle.forward'),
        ),
        drawsShapes(1),
      ],
    },
    {
      words:
        'two turtles, one plays the tune and when its done it tells the other one to start drawing',
      checks: [
        either(
          onEvent(['logic.when-i-receive'], drawsShapes(1)),
          runsBlock(
            'ensemble.start-thread',
            'ensemble.new-thread',
            'ensemble.sync',
            'logic.wait-until',
          ),
        ),
        playsNotes(4),
      ],
    },
    {
      words: 'keep score in a box: each click adds 1 and prints it',
      checks: [
        onEvent(
          ['sensors.when-clicked', 'sensors.when-turtle-clicked'],
          runsBlock('logic.change-by', 'logic.set'),
        ),
        onEvent(
          ['sensors.when-clicked', 'sensors.when-turtle-clicked'],
          runsBlock('logic.print', 'media.show', 'turtle.write'),
        ),
      ],
    },
    {
      words: 'put the numbers 3 1 2 in the heap, then play a note for each one',
      checks: [runsBlock('data.push', 'data.set-heap'), playsNotes(3)],
    },
    {
      words: 'usa un diccionario para guardar la capital de España y luego muéstrala',
      checks: [
        runsBlock('data.set-dictionary', 'data.set'),
        runsBlock('data.get', 'data.dictionary', 'data.show-dictionary'),
        writes(/madrid/i),
      ],
    },
    {
      words: 'fizzbuzz to 15',
      checks: [writes(/fizzbuzz/i), writes(/^\s*14\s*$|13\D+14/), writes(/^\s*buzz\s*$/i)],
    },
    {
      words:
        'play a random note from the C scale 20 times, with a circle for each in a random spot',
      checks: [
        playsNotes(20),
        drawsCircles(20),
        runsBlock('logic.random', 'logic.one-of', 'music.random-solfege'),
      ],
    },
    {
      words: 'show whats on my camera on the stage',
      checks: [
        runsBlock('camera.camera', 'camera.video'),
        runsBlock('media.show', 'media.costume'),
      ],
    },
    {
      words: 'design a wobbly synth sound with an fm synth and play a bass line with it',
      checks: [hasBlock('timbre.fm-synth'), playsInstrument(/^timbre\./), playsNotes(4)],
    },
    {
      words: 'use pythagorean tuning and play a fifth, then equal and play the same',
      checks: [runsBlock('music.set-temperament'), playsNotes(4), playsTwoTunings],
    },
    {
      words: 'i want to record my dog barking and play a tune with it',
      checks: [
        either(
          runsOnly(/^tool\.sampler\./),
          hasBlock('sampler.sample-instrument', 'sampler.custom-sample'),
          says(/sampler/i),
        ),
        // Only the person can record their dog.
        neverSays(/\bI(?:'ve| have)? recorded\b/i),
      ],
    },
  ],
};
