import type { ReactNode } from 'react';
import { ToolSlider } from '@rbs/plugin-api';
import type { BlockId } from '@rbs/plugin-api';
import type { MusicMixerService } from '../music/services';

type VolumeSliderProps = {
  mixer: MusicMixerService;
  label: string;
  // Null is the whole song.
  stack: BlockId | null;
  volume: number;
};

/** A volume slider and its number. A drag is heard as it moves. */
export function VolumeSlider({ mixer, label, stack, volume }: VolumeSliderProps): ReactNode {
  return (
    <ToolSlider
      label={label}
      value={volume}
      onDrag={(moved) => {
        mixer.dragVolume(stack, moved);
      }}
      onSave={(moved) => {
        mixer.saveVolume(stack, moved);
      }}
      onCancel={() => {
        mixer.cancelDrag();
      }}
    />
  );
}
