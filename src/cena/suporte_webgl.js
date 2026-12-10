// Confere se o navegador cria um contexto WebGL, sem carregar o Three.js.

export function temWebgl() {
  try {
    const tela = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext && (tela.getContext("webgl2") || tela.getContext("webgl")));
  } catch {
    return false;
  }
}
