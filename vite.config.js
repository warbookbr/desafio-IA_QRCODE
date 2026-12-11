import { defineConfig } from "vite";

// O Pages publica o jogo em https://warbookbr.github.io/desafio-IA_QRCODE/,
// por isso todos os caminhos do build partem deste prefixo.
export const CAMINHO_BASE = "/desafio-IA_QRCODE/";

export default defineConfig({
  base: CAMINHO_BASE,
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // Sem o polyfill de modulepreload, o bundle leva só o nosso código e o das
    // dependências de produção (listadas em THIRD-PARTY-NOTICES.md).
    modulePreload: false,
    // O Three.js sozinho passa de 500 KB minificado; quem limita o peso de
    // verdade é o gate tools/verificar_peso.mjs (peso.config.json).
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      // Mantém no bundle os comentários de licença (@license) das dependências.
      output: { comments: { legal: true } },
    },
  },
  test: {
    // Dois projetos: "unidade" (gate rápido) descobre sozinho os testes de cada
    // módulo em src/**/testes/ e os das ferramentas em tests/unidade/;
    // "navegador" roda os testes lentos, com Chromium (tests/navegador/ e
    // src/**/testes/navegador/).
    projects: [
      {
        extends: true,
        test: {
          name: "unidade",
          include: ["tests/unidade/**/*.test.js", "src/**/testes/**/*.test.js"],
          exclude: ["src/**/testes/navegador/**"],
          // Tira GIT_DIR e afins herdados do pre-commit (ver o arquivo).
          setupFiles: ["tests/unidade/limpar_ambiente_git.js"],
        },
      },
      {
        extends: true,
        test: {
          name: "navegador",
          include: ["tests/navegador/**/*.test.js", "src/**/testes/navegador/**/*.test.js"],
          setupFiles: ["tests/unidade/limpar_ambiente_git.js"],
          // Um arquivo por vez: sem placa de vídeo (CI), o 3D de um teste toma a
          // CPU e o outro estoura o tempo esperando a página ficar pronta.
          fileParallelism: false,
        },
      },
    ],
  },
});
