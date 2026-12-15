import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import noFeatureWords from './scripts/no-feature-words.ts';

const USER_TEXT_RULES = [
  {
    selector: 'JSXText[value=/\\S/]',
    message: 'Words shown to users come from text/ files.',
  },
  {
    selector: 'JSXAttribute[name.name=/^(title|alt|placeholder|aria-label)$/] > Literal',
    message: 'Words shown to users come from text/ files.',
  },
];

const COLOR_VALUE = '/#[0-9a-fA-F]{3,8}\\b|\\b(rgb|hsl)a?\\(/';
const COLOR_RULES = [
  {
    selector: `Literal[value=${COLOR_VALUE}]`,
    message: "Colour values live only in a plugin's colors.ts or a base theme file.",
  },
  {
    selector: `TemplateElement[value.raw=${COLOR_VALUE}]`,
    message: "Colour values live only in a plugin's colors.ts or a base theme file.",
  },
];

const NO_MATH_RANDOM = {
  object: 'Math',
  property: 'random',
  message: 'Use ctx.random(), so runs repeat.',
};

export default defineConfig([
  globalIgnores([
    '**/dist/',
    '.claude/',
    'Context/',
    'docs/',
    'scripts/fixtures/',
    'scripts/plugin-template/',
    '**/*.json',
  ]),
  {
    linterOptions: {
      // Nobody switches a rule off with a comment. Change the rule in review instead.
      noInlineConfig: true,
    },
  },
  {
    files: ['**/*.{ts,tsx,js}'],
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'max-lines-per-function': ['warn', { max: 40, skipBlankLines: true, skipComments: true }],
      'max-lines': ['warn', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-depth': ['error', 3],
      'max-params': ['warn', 4],
      complexity: ['warn', 10],
      'id-length': ['error', { min: 2, exceptions: ['i', 'j', 'x', 'y'], properties: 'never' }],
      'no-console': 'error',
      'no-empty': ['error', { allowEmptyCatch: false }],
      'no-restricted-properties': ['error', NO_MATH_RANDOM],
      'no-restricted-syntax': ['error', ...USER_TEXT_RULES, ...COLOR_RULES],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'variable',
          types: ['boolean'],
          format: ['PascalCase'],
          prefix: ['is', 'has', 'can', 'should', 'was', 'needs'],
        },
      ],
    },
  },
  {
    files: ['base/engine/src/dev-log.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['plugins/**/colors.ts'],
    rules: { 'no-restricted-syntax': ['error', ...USER_TEXT_RULES] },
  },
  {
    // Only program timing must use the clock. UI code may use page timers.
    files: ['base/engine/**', 'plugins/*/blocks/**'],
    rules: {
      'no-restricted-properties': [
        'error',
        NO_MATH_RANDOM,
        { object: 'Date', property: 'now', message: 'Use the clock for program time.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'setTimeout', message: 'Use the clock for program time.' },
        { name: 'setInterval', message: 'Use the clock for program time.' },
      ],
    },
  },
  {
    files: ['base/**'],
    plugins: { rbs: { rules: { 'no-feature-words': noFeatureWords } } },
    rules: { 'rbs/no-feature-words': 'error' },
  },
  {
    files: ['base/**/themes/**'],
    rules: { 'no-restricted-syntax': ['error', ...USER_TEXT_RULES] },
  },
]);
