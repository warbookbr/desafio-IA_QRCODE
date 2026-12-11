// Revisão do PR #20, achado 1: a cesta do mês medida pelo que foi comprado, e
// não pelo que foi pago. Os quatro robôs do minijogo de compras
// (src/minijogos/compras-em-cartoes/) jogam um mês pelo núcleo, em cada
// dificuldade; o resultado leva `coberturaDaCesta`, a parte da lista comprada
// (itens comprados sobre os itens da lista), que o minijogo passa a devolver
// (etapa 3 do orquestrador). Quem compara preço não pode perder saúde pela cesta.
import { describe, expect, it } from "vitest";
import { ROBOS, jogarComRobo } from "../../minijogos/compras-em-cartoes/robos/robos_compras.js";
import { aplicarResultado, estadoParaMinijogo, fecharMes, iniciarMes, iniciarPartida } from "../regras/mes.js";
import { DIFICULDADES } from "../regras/valores_da_dificuldade.js";

const SEMENTES = 50;

/** Um mês com uma ida ao mercado do robô; devolve o balanço e a cobertura informada. */
function mesComCompras(nome, semente, dificuldade) {
  const mes = iniciarMes(iniciarPartida({ semente, dificuldade }));
  const { partida, avaliacao, resultado } = jogarComRobo(nome, estadoParaMinijogo(mes));
  const coberturaDaCesta = avaliacao.itensComprados / partida.lista.itens.length;
  const aplicado = aplicarResultado(mes, { ...resultado, coberturaDaCesta }, { tipo: "compras" });
  expect(aplicado.erros).toBeUndefined();
  return { balanco: fecharMes(aplicado.mes), coberturaDaCesta };
}

describe("os robôs do minijogo de compras jogando o mês pelo núcleo", () => {
  it.each(Object.keys(DIFICULDADES))("na %s, o comparador compra a lista inteira e não perde saúde pela cesta", (dificuldade) => {
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const { balanco, coberturaDaCesta } = mesComCompras("comparador", semente, dificuldade);
      expect(coberturaDaCesta).toBe(1);
      expect(balanco.cestaDoMes).toMatchObject({ medida: "cobertura", partePontosBase: 10000, saude: 0 });
      // O gasto do minijogo é bem menor que a cesta de referência do núcleo: pelo dinheiro, perderia saúde.
      expect(balanco.cestaDoMes.compradaCentavos).toBeLessThan(balanco.cestaDoMes.minimaCentavos);
    }
  });

  it("os quatro robôs compram a lista inteira: nenhum perde saúde pela cesta, e a diferença fica no dinheiro e na saúde da partida", () => {
    for (const nome of Object.keys(ROBOS)) {
      for (let semente = 1; semente <= SEMENTES; semente += 1) {
        const { balanco, coberturaDaCesta } = mesComCompras(nome, semente, "normal");
        expect([nome, coberturaDaCesta, balanco.cestaDoMes.saude]).toEqual([nome, 1, 0]);
      }
    }
  });
});
