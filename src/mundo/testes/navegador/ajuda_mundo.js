// Ajudas comuns aos testes de navegador do mundo (mundo_*.test.js): tamanhos de
// tela, toque num encaixe pela projeção da câmera e toque direto no canvas.
import { encaixePorId } from "../../regras/encaixes.js";

export const TAMANHOS = [
  [360, 640],
  [390, 844],
  [1280, 720],
  [1920, 1080],
];

export const caixa = (pagina, seletor) => pagina.locator(seletor).first().boundingBox();
/**
 * Pontos de um encaixe, do centro para as bordas: um móvel ou uma janela pode
 * ter o centro atrás de outro móvel ou de uma parede, e o toque vale num ponto visível dele.
 */
export function pontosDoEncaixe(id) {
  const { pos, tamanho } = encaixePorId(id);
  const desvios = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]];
  return [0.5, 0.8, 0.25].flatMap((altura) => desvios.map(([dx, dz]) => [pos[0] + dx * tamanho[0], pos[1] + tamanho[1] * altura, pos[2] + dz * tamanho[2]]));
}
/** Toca pontos do encaixe até um abrir o balão esperado; devolve o ponto da tela (ou null). */
export async function tocarNoEncaixe(pagina, alvo, esperado, tocar = (p) => pagina.mouse.click(p.x, p.y)) {
  for (const ponto of pontosDoEncaixe(alvo)) {
    const p = await pagina.evaluate((x) => window.__mundo.projetar(x), ponto);
    await tocar(p);
    const balao = await pagina.evaluate(() => window.__mundo.estado().balao);
    if (balao?.objeto === esperado.objeto && (!esperado.alvo || balao.alvo === esperado.alvo)) return p;
    if (balao) await pagina.keyboard.press("Escape");
  }
  return null;
}
/** Toque curto direto no canvas, mesmo com algo por cima. */
export const tocarNoCanvas = (pagina, { x, y }) =>
  pagina.locator("canvas").evaluate((canvas, { x, y }) => {
    const base = { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", bubbles: true, isPrimary: true, button: 0 };
    canvas.dispatchEvent(new PointerEvent("pointerdown", base));
    canvas.dispatchEvent(new PointerEvent("pointerup", base));
  }, { x, y });
export const abrirObjeto = (pagina, id) => pagina.locator(`.alvo-objeto[data-objeto="${id}"]`).evaluate((b) => b.click());
