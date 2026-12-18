// The layer and plugin import rules. Each rule has a fixture in scripts/fixtures/imports.
const NPM_TYPES = ['npm', 'npm-dev', 'npm-optional', 'npm-peer', 'npm-no-pkg', 'npm-unknown'];

const LAYER_RULES = [
  {
    name: 'plugin-api-imports-no-layer',
    from: { path: '^base/plugin-api/' },
    to: { path: '^base/', pathNot: '^base/plugin-api/' },
  },
  {
    name: 'kernel-imports-only-lower-layers',
    from: { path: '^base/kernel/' },
    to: { path: '^base/(program|engine|app)/' },
  },
  {
    name: 'program-imports-only-lower-layers',
    from: { path: '^base/program/' },
    to: { path: '^base/(engine|app)/' },
  },
  {
    name: 'engine-imports-only-lower-layers',
    from: { path: '^base/engine/' },
    to: { path: '^base/app/' },
  },
  {
    name: 'base-imports-no-entry',
    from: { path: '^base/' },
    to: { path: '^apps/' },
  },
];

const PLUGIN_RULES = [
  {
    name: 'base-imports-no-plugin',
    from: { path: '^base/' },
    to: { path: '^plugins/' },
  },
  {
    name: 'plugin-imports-only-plugin-api',
    from: { path: '^plugins/', pathNot: '^plugins/[^/]+/tests/' },
    to: { path: '^(base|apps)/', pathNot: '^base/plugin-api/' },
  },
  {
    // A plugin's tests may also use the Kernel, to load the plugin with only its needs.
    name: 'plugin-tests-import-only-plugin-api-and-kernel',
    from: { path: '^plugins/[^/]+/tests/' },
    to: { path: '^(base|apps)/', pathNot: '^base/(plugin-api|kernel)/' },
  },
  {
    name: 'plugin-imports-only-other-plugins-services',
    from: { path: '^plugins/([^/]+)/' },
    to: { path: '^plugins/', pathNot: ['^plugins/$1/', '^plugins/[^/]+/services[.]ts$'] },
  },
  {
    name: 'plugin-imports-other-plugins-services-as-types',
    from: { path: '^plugins/([^/]+)/' },
    to: {
      path: '^plugins/[^/]+/services[.]ts$',
      pathNot: '^plugins/$1/',
      dependencyTypesNot: ['type-only'],
    },
  },
];

const LIBRARY_RULES = [
  {
    name: 'plugin-uses-only-allowed-libraries',
    from: { path: '^plugins/', pathNot: '^plugins/[^/]+/tests/' },
    to: {
      dependencyTypes: [...NPM_TYPES, 'core'],
      pathNot: 'node_modules/(react|react-dom|@types/react|tone|fflate|mediabunny|three)/',
    },
  },
  {
    name: 'tone-only-in-sound',
    from: { pathNot: '^plugins/sound/' },
    to: { path: 'node_modules/tone/' },
  },
  {
    name: 'three-only-in-intro',
    from: { pathNot: '^plugins/intro/' },
    to: { path: 'node_modules/three/' },
  },
  {
    name: 'mediabunny-only-in-export-video',
    from: { pathNot: '^plugins/export-video/' },
    to: { path: 'node_modules/mediabunny/' },
  },
  {
    name: 'zustand-only-in-app',
    from: { pathNot: '^base/app/' },
    to: { path: 'node_modules/zustand/' },
  },
  {
    name: 'pwa-only-in-studio',
    from: { pathNot: '^apps/studio/' },
    to: { path: 'node_modules/(vite-plugin-pwa|workbox-[^/]+)/' },
  },
];

// The libraries the server may use, with their types. jsonwebtoken may be used only in server/git-planet/.
const SERVER_LIBRARIES = 'express|express-rate-limit|cors|octokit|jsonwebtoken';
const SERVER_LIBRARY_PATH = `(^|node_modules/)(@types/)?(${SERVER_LIBRARIES})(/|$)`;
const JSONWEBTOKEN_PATH = '(^|node_modules/)(@types/)?jsonwebtoken(/|$)';

// The server runs on its own, outside the app: it uses Node's built-in parts, its own files and a few libraries.
const SERVER_RULES = [
  {
    name: 'server-uses-only-allowed-packages',
    from: { path: '^server/', pathNot: '^server/tests/' },
    to: { dependencyTypes: NPM_TYPES, pathNot: SERVER_LIBRARY_PATH },
  },
  {
    // An import that can't be found, like a fixture's, keeps its bare name, so the paths also match that.
    name: 'server-libraries-only-in-server',
    from: { pathNot: '^server/' },
    to: { path: SERVER_LIBRARY_PATH },
  },
  {
    name: 'jsonwebtoken-only-in-git-planet',
    from: { pathNot: '^server/git-planet/' },
    to: { path: JSONWEBTOKEN_PATH },
  },
  {
    name: 'server-imports-no-app-code',
    from: { path: '^server/' },
    to: { path: '^(apps|base|plugins)/' },
  },
  {
    name: 'nothing-imports-server',
    from: { pathNot: '^server/' },
    to: { path: '^server/' },
  },
];

const SAFETY_RULES = [
  {
    name: 'no-circular',
    from: {},
    to: { circular: true, viaOnly: { dependencyTypesNot: ['type-only'] } },
  },
  {
    name: 'no-unresolvable',
    from: {},
    // `virtual:` modules are made by a Vite plugin during the build, like vite-plugin-pwa's register code.
    to: { couldNotResolve: true, pathNot: '^virtual:' },
  },
];

/** @type {import('dependency-cruiser').IConfiguration} */
export default {
  forbidden: [
    ...LAYER_RULES,
    ...PLUGIN_RULES,
    ...LIBRARY_RULES,
    ...SERVER_RULES,
    ...SAFETY_RULES,
  ].map((rule) => ({
    severity: 'error',
    ...rule,
  })),
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: {
      path: '^([.]claude|Context|docs|scripts/fixtures|scripts/plugin-template)/|(^|/)(dist|node_modules)/',
    },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};
