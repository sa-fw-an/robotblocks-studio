import type { Project, SettingDefinition, SettingsApi } from '@rbs/plugin-api';
import type { LilypondOptions } from './lilypond-score';

// User settings, so the words are kept between projects, as a name typed once should be. The
// Settings screen can't change project settings yet.
const titleSetting: Extract<SettingDefinition, { type: 'text' }> = {
  name: 'title',
  label: 'export-lilypond.settings.title.label',
  scope: 'user',
  type: 'text',
  default: '',
};

const fileNameSetting: Extract<SettingDefinition, { type: 'text' }> = {
  name: 'fileName',
  label: 'export-lilypond.settings.fileName.label',
  scope: 'user',
  type: 'text',
  default: '',
};

const authorSetting: Extract<SettingDefinition, { type: 'text' }> = {
  name: 'author',
  label: 'export-lilypond.settings.author.label',
  scope: 'user',
  type: 'text',
  default: '',
};

const dedicationSetting: Extract<SettingDefinition, { type: 'text' }> = {
  name: 'dedication',
  label: 'export-lilypond.settings.dedication.label',
  scope: 'user',
  type: 'text',
  default: '',
};

const copyrightSetting: Extract<SettingDefinition, { type: 'text' }> = {
  name: 'copyright',
  label: 'export-lilypond.settings.copyright.label',
  scope: 'user',
  type: 'text',
  default: '',
};

const taglineSetting: Extract<SettingDefinition, { type: 'text' }> = {
  name: 'tagline',
  label: 'export-lilypond.settings.tagline.label',
  scope: 'user',
  type: 'text',
  default: '',
};

const includesMidiSetting: Extract<SettingDefinition, { type: 'yes-no' }> = {
  name: 'includesMidi',
  label: 'export-lilypond.settings.includesMidi.label',
  scope: 'user',
  type: 'yes-no',
  default: true,
};

const includesTablatureSetting: Extract<SettingDefinition, { type: 'yes-no' }> = {
  name: 'includesTablature',
  label: 'export-lilypond.settings.includesTablature.label',
  scope: 'user',
  type: 'yes-no',
  default: false,
};

/** The LilyPond file's settings, shown in Settings under this plugin. */
export const lilypondSettings = [
  titleSetting,
  fileNameSetting,
  authorSetting,
  dedicationSetting,
  copyrightSetting,
  taglineSetting,
  includesMidiSetting,
  includesTablatureSetting,
];

// `settings` is the plugin's `api.settings`, or a block's `ctx.setting`, so the Export menu and the save block agree.
/** The options the user chose in Settings, for the next LilyPond file. */
export function readLilypondOptions(settings: Pick<SettingsApi, 'read'>): LilypondOptions {
  return {
    title: settings.read(titleSetting),
    author: settings.read(authorSetting),
    dedication: settings.read(dedicationSetting),
    copyright: settings.read(copyrightSetting),
    tagline: settings.read(taglineSetting),
    includesMidi: settings.read(includesMidiSetting),
    includesTablature: settings.read(includesTablatureSetting),
  };
}

/** The Export menu's name for the LilyPond file, without `.ly`: the file name from Settings, else the project title. */
export function lilypondFileName(settings: Pick<SettingsApi, 'read'>, project: Project): string {
  // People often type the extension too, and the base adds it again.
  const name = settings.read(fileNameSetting).trim().replace(/\.ly$/i, '');
  return name === '' ? project.title : name;
}
