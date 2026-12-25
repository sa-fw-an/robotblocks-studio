import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import type { MusicMixerService } from '../music/services';

const LOUDEST = 100;

type VolumeSliderProps = {
  mixer: MusicMixerService;
  label: string;
  // Null is the whole song.
  stack: BlockId | null;
  volume: number;
};

// A drag is heard as it moves, and changes the project once, when it ends, so one undo takes it back.
function useDrag({ mixer, stack, volume }: VolumeSliderProps) {
  const [dragged, setDragged] = useState<number>();
  // A window closed in the middle of a drag leaves the saved volume playing.
  useEffect(() => {
    return () => {
      mixer.cancelDrag();
    };
  }, [mixer]);
  const move = (moved: number): void => {
    setDragged(moved);
    mixer.dragVolume(stack, moved);
  };
  const finish = (): void => {
    if (dragged === undefined) return;
    if (dragged === volume) mixer.cancelDrag();
    else mixer.saveVolume(stack, dragged);
    setDragged(undefined);
  };
  return { shown: Math.round(dragged ?? volume), move, finish };
}

/** A volume slider and its number. */
export function VolumeSlider(props: VolumeSliderProps): ReactNode {
  const { shown, move, finish } = useDrag(props);
  return (
    <>
      <input
        type="range"
        className="mixer-slider"
        aria-label={props.label}
        aria-valuetext={`${String(shown)}%`}
        min={0}
        max={LOUDEST}
        value={shown}
        onChange={(event) => {
          move(Number(event.target.value));
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
        onKeyUp={finish}
        onBlur={finish}
      />
      <span className="mixer-number" aria-hidden="true">
        {shown}
      </span>
    </>
  );
}
