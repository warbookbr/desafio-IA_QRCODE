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
    include: ["tests/**/*.test.js"],
  },
});
