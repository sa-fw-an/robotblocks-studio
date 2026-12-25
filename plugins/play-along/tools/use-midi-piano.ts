import { useEffect, useRef, useState } from 'react';
import { pause, pressPianoKey, releaseKeys, releasePianoKey } from '../player';
import type { Player } from '../player';
import { isMidiAllowed, listenToMidi } from './midi-piano';
import type { MidiListener } from './midi-piano';

/** Where MIDI is: `missing` in a browser without it, `off` until asked for, `on` with a piano, `none` with no piano plugged in, `refused` when the browser said no. */
export type MidiState = 'missing' | 'off' | 'on' | 'none' | 'refused';

const ID_START = 'midi/';
const MILLISECONDS_PER_SECOND = 1000;

// The player's hands of a MIDI piano, which counts its keys as they are on a real one.
function midiHands(player: Player): Pick<MidiListener, 'press' | 'release'> {
  const idOf = (key: number) => `${ID_START}${String(key)}`;
  return {
    press: (key, at) => {
      const pageTime = at / MILLISECONDS_PER_SECOND;
      pressPianoKey(player, { id: idOf(key), key, pageTime, hasOctave: true });
    },
    release: (key) => {
      releasePianoKey(player, idOf(key));
    },
  };
}

/** Plays the player from a MIDI piano. A piano unplugged lets go of its keys and pauses the song; `tellUnplugged` hears of it. */
export function useMidiPiano(player: Player, tellUnplugged: () => void) {
  const [state, setState] = useState<MidiState>(
    'requestMIDIAccess' in navigator ? 'off' : 'missing',
  );
  const stopListening = useRef<() => void>(undefined);
  const isOpen = useRef(true);
  const pianoCount = useRef(0);
  const countPianos = (count: number) => {
    if (count < pianoCount.current) {
      releaseKeys(player, ID_START);
      pause(player);
      tellUnplugged();
    }
    pianoCount.current = count;
    setState(count > 0 ? 'on' : 'none');
  };
  const connect = async () => {
    const stop = await listenToMidi({ ...midiHands(player), countPianos });
    if (stop === undefined) setState('refused');
    // The tool may have closed, or listened already, while the browser asked.
    else if (isOpen.current && stopListening.current === undefined) stopListening.current = stop;
    else stop();
  };
  useEffect(() => {
    isOpen.current = true;
    void isMidiAllowed().then((isAllowed) => {
      if (isAllowed && isOpen.current) void connect();
    });
    return () => {
      isOpen.current = false;
      stopListening.current?.();
      stopListening.current = undefined;
    };
  }, []);
  return { state, connect };
}
