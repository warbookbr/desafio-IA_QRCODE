import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: ["node_modules/", "dist/", "inspecao/"],
  },
  js.configs.recommended,
  {
    files: ["src/**/*.js"],
    ignores: ["src/regras/**"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.browser,
    },
  },
  {
    // Regras são JavaScript puro: sem globais de navegador, o no-undef acusa
    // localStorage, navigator, AudioContext etc. (ver tools/verificar_arquitetura.mjs).
    files: ["src/regras/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {},
    },
  },
  {
    files: ["tools/**/*.{js,mjs}", "tests/**/*.{js,mjs}", "*.config.js", ".tmp/**/*.{js,mjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.node,
    },
  },
  {
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true }],
      eqeqeq: "error",
      "prefer-const": "error",
    },
  },
];
