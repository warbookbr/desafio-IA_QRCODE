// Carga dos modelos aos poucos: a casa do jogador primeiro (corpo, fachada,
// telhado, tampa e tudo o que fica dentro da pegada dela: portas, janelas e
// móveis), depois o resto do mais perto da casa para o mais longe, com no
// máximo LIMITE_DE_PEDIDOS ao mesmo tempo. Cada encaixe pede só o arquivo do
// nível dele (cena/modelos.js). JavaScript puro.
import { ENCAIXE_DA_CASA, pegada } from "./encaixes.js";

export const LIMITE_DE_PEDIDOS = 4;
const PECAS_DA_CASA = /^casa-jogador/;

/** Se o encaixe é da casa do jogador: a casa em si ou algo do grupo "casa" dentro da pegada dela. */
export function ehDaCasa(encaixe) {
  if (PECAS_DA_CASA.test(encaixe.peca)) return true;
  if (encaixe.grupo !== "casa" || !ENCAIXE_DA_CASA) return false;
  const { x, z } = pegada(ENCAIXE_DA_CASA);
  const folga = 0.05;
  return encaixe.pos[0] >= x[0] - folga && encaixe.pos[0] <= x[1] + folga && encaixe.pos[2] >= z[0] - folga && encaixe.pos[2] <= z[1] + folga;
}

const distanciaDaCasa = (encaixe) => Math.hypot(encaixe.pos[0] - (ENCAIXE_DA_CASA?.pos[0] ?? 0), encaixe.pos[2] - (ENCAIXE_DA_CASA?.pos[2] ?? 0));

/** Os encaixes na ordem de carga: o corpo da casa, o resto da casa, e o resto pela distância até a casa. */
export function ordemDeCarga(encaixes) {
  const peso = (e) => (e === ENCAIXE_DA_CASA || e.id === ENCAIXE_DA_CASA?.id ? 0 : ehDaCasa(e) ? 1 : 2);
  return [...encaixes].sort((a, b) => peso(a) - peso(b) || distanciaDaCasa(a) - distanciaDaCasa(b));
}

/**
 * Roda `tarefa(item)` para cada item, na ordem, com no máximo `limite` ao
 * mesmo tempo. Devolve os resultados na ordem dos itens (null para a que
 * falhou ou não começou). Com `parar()` verdadeiro, nenhuma tarefa nova começa.
 * `ceder()`, quando dado, é esperado antes de cada tarefa: devolve a vez à
 * página (toques e quadros) entre um modelo e outro (mundo 2a.3, lentidão depois de "pronta").
 */
export async function montarAosPoucos(itens, tarefa, { limite = LIMITE_DE_PEDIDOS, parar = () => false, ceder = null } = {}) {
  const resultados = new Array(itens.length).fill(null);
  let proximo = 0;
  const trabalhador = async () => {
    while (proximo < itens.length && !parar()) {
      const indice = proximo;
      proximo += 1;
      try {
        if (ceder) await ceder();
        resultados[indice] = await tarefa(itens[indice]);
      } catch {
        resultados[indice] = null;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador));
  return resultados;
}
