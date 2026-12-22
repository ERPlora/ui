import tseslint from "typescript-eslint";
import pluginVue from "eslint-plugin-vue";

const restricted = ["fetch", "EventSource", "WebSocket", "XMLHttpRequest"].map((name) => ({
  name,
  message: "Network access goes through the SDK (src/sdk).",
}));

export default [
  { ignores: ["dist/**", "node_modules/**", "coverage/**"] },
  ...tseslint.configs.recommended,
  ...pluginVue.configs["flat/recommended"],
  {
    files: ["**/*.vue"],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    // `slot="start|end|icon-only|action"` on ion-* (and on HubIcon, which renders ion-icon) is the
    // Web Components slot of Ionic, not Vue 2's deprecated slot syntax.
    files: ["**/*.vue"],
    rules: { "vue/no-deprecated-slot-attribute": ["error", { ignore: ["/^ion-/", "HubIcon"] }] },
  },
  {
    // Vue writes the whole `class` again when a bound one changes, over the classes Ionic keeps on its modal: without
    // `overlay-hidden`, a closed one stays over the screen taking the touches.
    files: ["**/*.vue"],
    rules: {
      "vue/no-restricted-v-bind": [
        "error",
        {
          argument: "class",
          element: "/^(ion-modal|IonModal)$/",
          message: "A bound class takes Ionic's own (overlay-hidden) off an ion-modal: use a fixed class and a bound data-* attribute.",
        },
      ],
    },
  },
  {
    // Ionic draws the box of `fill` only in its `md` mode, and the shell runs in `ios`: without the mode, the field shows
    // as loose text.
    files: ["**/*.vue"],
    rules: {
      "vue/no-restricted-syntax": [
        "error",
        {
          selector:
            'VElement[name=/^ion-?(input|select|textarea)$/] > VStartTag:has(VAttribute[key.name="fill"], VAttribute[key.argument.name="fill"]):not(:has(VAttribute[key.name="mode"][value.value="md"]))',
          message: 'A field with `fill` carries mode="md": in the ios mode of the shell Ionic draws no box.',
        },
      ],
    },
  },
  {
    files: ["src/**/*.ts", "src/**/*.vue"],
    ignores: ["src/sdk/**"],
    rules: { "no-restricted-globals": ["error", ...restricted] },
  },
  // A function a person can follow. The ones that already broke these limits are frozen in
  // eslint-suppressions.json, which ESLint fails on once a suppression is no longer needed.
  {
    rules: {
      complexity: ["error", 15],
      "max-depth": ["error", 4],
      "max-params": ["error", 3],
      "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
    },
  },
  // A component measured by blocks: the function limits see neither its template nor its style.
  {
    files: ["**/*.vue"],
    rules: { "vue/max-lines-per-block": ["error", { template: 250, script: 300, style: 150 }] },
  },
  // A test's describe block is one long function, and a test helper takes what the case needs.
  // The extensions are named: a bare `*.test.*` would make ESLint parse a `*.test.sh` script.
  {
    files: ["**/*.{test,spec}.{ts,tsx,js,mjs,cjs,vue}", "**/__tests__/**", "**/e2e/**"],
    rules: { "max-params": "off", "max-lines-per-function": "off" },
  },
];
