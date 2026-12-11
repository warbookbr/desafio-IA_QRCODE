// Confere se o navegador cria um contexto WebGL 2 (o Three.js 0.187 não roda
// em WebGL 1), sem carregar o Three.js.

export function temWebgl(documento = globalThis.document) {
  try {
    return Boolean(documento.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}
