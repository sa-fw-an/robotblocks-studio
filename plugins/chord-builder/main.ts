import { definePlugin } from '@rbs/plugin-api';
import chordBuilderBlock from './blocks/chord-builder';
import { ChordBuilderView } from './chord-builder-view';

export default definePlugin({
  blocks: [chordBuilderBlock],
  templates: [
    // The palette's chord builder: set key C major inside.
    {
      name: 'chord-builder',
      palette: 'tools.tools',
      block: { name: 'chord-builder.chord-builder', inside: { do: [{ name: 'music.set-key' }] } },
      insteadOf: 'chord-builder.chord-builder',
    },
  ],
  tools: [
    {
      name: 'builder',
      title: 'chord-builder.title',
      description: 'chord-builder.toolDescription',
      group: 'tools.make',
      color: 'music.pitch',
      icon: 'layers',
      view: ChordBuilderView,
      minWidth: 400,
      minHeight: 540,
    },
  ],
});
