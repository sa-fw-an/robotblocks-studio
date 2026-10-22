import type { PluginSet } from './plugin-set';

/** Picks the preset the user chose in the welcome, then tells the plugins of the new set, so a tour can start (09 §11.3, §11.4). */
export async function answerWelcome(pluginSet: PluginSet, presetId: string): Promise<void> {
  await pluginSet.choosePreset(presetId);
  pluginSet.read().base.kernel.messages.send('app.welcomed', {});
}
