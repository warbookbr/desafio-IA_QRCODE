// Posição do balão ancorado a um objeto, pura: acima do objeto, com a seta
// apontando para ele; se não couber acima, vai para baixo. Nunca sai da tela
// nem entra na barra do topo; a seta fica longe das curvas dos cantos.
const CURVA = 24;
const limitar = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));

/**
 * ancora: { x, y } do objeto na tela (px); balao e tela: { largura, altura };
 * opcoes: { topo (barra), margem (laterais), seta (altura da seta), base }.
 * Devolve { esquerda, topo, lado: "acima" | "abaixo", setaX, fora }.
 */
export function posicionarBalao(ancora, balao, tela, { topo, margem, seta, base }) {
  const esquerda = limitar(ancora.x - balao.largura / 2, margem, tela.largura - margem - balao.largura);
  const acima = ancora.y - seta - balao.altura;
  const lado = acima >= topo ? "acima" : "abaixo";
  const topoBruto = lado === "acima" ? acima : ancora.y + seta;
  const topoFinal = limitar(topoBruto, topo, tela.altura - base - balao.altura);
  const fora = ancora.x < 0 || ancora.x > tela.largura || ancora.y < 0 || ancora.y > tela.altura;
  return { esquerda, topo: topoFinal, lado, setaX: limitar(ancora.x - esquerda, CURVA, balao.largura - CURVA), fora };
}

/**
 * Quantos px o mundo precisa descer para o balão caber acima do objeto, sem
 * cobri-lo (0 se já cabe). Nunca empurra o objeto para além de `limiteY`.
 */
export function espacoQueFalta(ancora, balao, { topo, seta, folga = 8, limiteY = Infinity }) {
  const falta = topo + balao.altura + seta + folga - ancora.y;
  return Math.max(0, Math.min(falta, limiteY - ancora.y));
}
