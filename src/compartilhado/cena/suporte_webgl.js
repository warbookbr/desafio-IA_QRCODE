// Confere se o navegador cria um contexto WebGL 2 (o Three.js 0.187 não roda
// em WebGL 1), sem carregar o Three.js.

export function temWebgl(documento = globalThis.document) {
  try {
    return Boolean(documento.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

/** Nome do renderizador do WebGL 2 (ex.: "… SwiftShader driver"), ou "" se não der para saber. */
export function nomeDoRenderizador(documento = globalThis.document) {
  try {
    const contexto = documento.createElement("canvas").getContext("webgl2");
    if (!contexto) return "";
    const info = contexto.getExtension("WEBGL_debug_renderer_info");
    const nome = info ? contexto.getParameter(info.UNMASKED_RENDERER_WEBGL) : contexto.getParameter(contexto.RENDERER);
    contexto.getExtension("WEBGL_lose_context")?.loseContext();
    return String(nome ?? "");
  } catch {
    return "";
  }
}
