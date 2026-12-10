import { defineConfig } from "vite";

// O Pages publica o jogo em https://warbookbr.github.io/desafio-IA_QRCODE/,
// por isso todos os caminhos do build partem deste prefixo.
export const CAMINHO_BASE = "/desafio-IA_QRCODE/";

export default defineConfig({
  base: CAMINHO_BASE,
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // Sem o polyfill/auxiliar de preload, o bundle leva só o nosso código e o
    // das dependências de produção (listadas em THIRD-PARTY-NOTICES.md).
    modulePreload: false,
  },
  test: {
    include: ["tests/**/*.test.js"],
  },
});
