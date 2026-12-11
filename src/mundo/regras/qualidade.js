// Qualidade do desenho pelo renderizador: sem placa de vídeo (renderizador de
// software, como SwiftShader ou llvmpipe), cada quadro custa caro na CPU; o
// mundo desenha com menos pixels, sem antisserrilhado e com sombra menor, para
// continuar respondendo ao toque.

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** Se o nome do renderizador (WEBGL_debug_renderer_info) é de software. */
export const renderizadorDeSoftware = (nome = "") => SOFTWARE.test(String(nome));

/**
 * Ajustes do renderizador: `antialias`, `densidade` (pixel ratio) e o lado do
 * mapa de sombra. `densidadeDaTela` é o devicePixelRatio.
 */
export function qualidade({ software = false, densidadeDaTela = 1 } = {}) {
  const densidade = Number.isFinite(densidadeDaTela) && densidadeDaTela > 0 ? densidadeDaTela : 1;
  if (software) return { antialias: false, densidade: Math.min(densidade, 1) * 0.75, sombra: 1024 };
  return { antialias: true, densidade: Math.min(densidade, 2), sombra: 2048 };
}
