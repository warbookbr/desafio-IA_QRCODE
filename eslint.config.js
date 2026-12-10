import js from "@eslint/js";
import globals from "globals";

// Pastas de JavaScript puro, as mesmas de tools/verificar_arquitetura.mjs.
const PASTAS_PURAS = ["src/**/regras/**/*.js", "src/nucleo/contrato/**/*.js"];

export default [
  {
    ignores: ["node_modules/", "dist/", "inspecao/"],
  },
  js.configs.recommended,
  {
    files: ["src/**/*.js"],
    ignores: PASTAS_PURAS,
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.browser,
    },
  },
  {
    // Regras e contrato são JavaScript puro: sem globais de navegador, o no-undef
    // acusa localStorage, navigator, AudioContext etc. (ver tools/verificar_arquitetura.mjs).
    files: PASTAS_PURAS,
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {},
    },
  },
  {
    // Testes dos módulos (src/<módulo>/testes/) rodam no Node, pelo Vitest.
    files: ["src/**/testes/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.node,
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
