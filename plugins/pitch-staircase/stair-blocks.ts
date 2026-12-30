import { applyAndShow } from '@rbs/plugin-api';
import type { BlockId, NewBlock, PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService } from '../music/services';
import type { ToolsService } from '../tools/services';
import type { Stair } from './stairs';
import { nearestSemitones } from './stair-pitch';
import { readSetupStairs } from './stairs';

// Hertz are saved with two decimals, as the stairs show them.
const HUNDREDTHS = 100;

/** The stairs the tool starts with, from the tool block that opened it; none when it opens from the tools list. */
export function readStartingStairs(api: PluginApi, toolBlock: BlockId | undefined): Stair[] {
  const tools = api.services.get<ToolsService>('tools');
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  return readSetupStairs(tools.listSetup(api.program.read(), toolBlock), pitches);
}

function roundHertz(hz: number): number {
  return Math.round(hz * HUNDREDTHS) / HUNDREDTHS;
}

// A stair made by a ratio keeps it: its hertz are the first stair's hertz times the ratio, as a `times` block.
function hertzBlock(stair: Stair): NewBlock {
  if (stair.top === stair.bottom)
    return { name: 'music.hertz', slots: { hz: roundHertz(stair.hz) } };
  const ratio = `${String(stair.top)}/${String(stair.bottom)}`;
  const times = { name: 'logic.times', slots: { left: roundHertz(stair.fromHz), right: ratio } };
  return { name: 'music.hertz', plugged: { hz: times } };
}

// A stair that is a pitch of the scale is saved as a pitch block, else as a hertz block. The action can
// play anywhere, so its pitches are spelled for the project's key setting.
function stairBlock(stair: Stair, key: MusicKeyService): NewBlock {
  const { semitones, cents } = nearestSemitones(stair.hz);
  if (cents === 0) {
    return { name: 'music.pitch', slots: { pitch: key.spellInProjectKey(semitones) } };
  }
  return hertzBlock(stair);
}

/** Writes the "stair" action, holding a pitch or hertz block for each stair, highest first, in one edit step. */
export function saveStairs(
  api: PluginApi,
  stairs: readonly Stair[],
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  const key = api.services.get<MusicKeyService>('music.key');
  const word = api.text.find('actionName');
  const blocks = stairs.map((stair) => stairBlock(stair, key));
  applyAndShow(
    api,
    tools.addActionStep(
      api.program.read(),
      { word, blocks },
      'pitch-staircase.steps.save',
      toolBlock,
    ),
  );
}
