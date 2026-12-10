// Robôs do mês: jogadores automáticos com semente que jogam vários meses seguidos
// pelas regras do núcleo. São o eval de equilíbrio do mês (testes/robos_do_mes.test.js):
// gastar sem planejar precisa levar ao negativo. Os parâmetros (não são regra do
// jogo, só do eval) estão no plano da etapa 2 do núcleo.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import { aplicarResultado, estadoParaMinijogo, fecharMes, iniciarMes, iniciarPartida, inicioDoProximoMes } from "../regras/mes.js";

/** Compras de comida planejadas da família no mês: R$ 1.100,00. */
export const COMPRAS_PLANEJADAS_CENTAVOS = 110000;

const ID = "compras-do-robo";

function compra(produto, valorCentavos, variacaoSaude, resumo) {
  return {
    minijogo: ID,
    variacaoDinheiroCentavos: valorCentavos === 0 ? 0 : -valorCentavos,
    variacaoSaude,
    itens: [{ produto, quantidade: 1, precoUnitarioCentavos: valorCentavos }],
    resumo,
  };
}

/** Parte das compras planejadas, em porcentagem inteira. */
const porcentagem = (pct) => Math.round((COMPRAS_PLANEJADAS_CENTAVOS * pct) / 100);

/** Compra sem lista (115% a 140% do planejado) e 3 a 6 compras por impulso; não olha o saldo. */
function gastador(estado) {
  const aleatorio = criarAleatorio(estado.semente);
  const resultados = [compra("Compras do mês sem lista", porcentagem(aleatorio.inteiro(115, 140)), aleatorio.inteiro(-4, -1), "Comprou sem lista.")];
  const impulsos = aleatorio.inteiro(3, 6);
  for (let i = 0; i < impulsos; i += 1) {
    resultados.push(compra("Lanche pedido por impulso", aleatorio.inteiro(4000, 9000), aleatorio.inteiro(-2, 0), "Pediu um lanche por impulso."));
  }
  return resultados;
}

/** Segue a lista (95% a 105%) dentro do que tem e só se permite um lazer se couber. */
function equilibrado(estado) {
  const aleatorio = criarAleatorio(estado.semente);
  const disponivel = Math.max(0, estado.saldoCentavos);
  const valorCompras = Math.min(porcentagem(aleatorio.inteiro(95, 105)), disponivel);
  const resultados = [compra("Compras do mês com lista", valorCompras, aleatorio.inteiro(1, 3), "Comprou com lista.")];
  const lazer = aleatorio.inteiro(10000, 15000);
  if (disponivel - valorCompras >= lazer) resultados.push(compra("Passeio da família", lazer, 0, "Passeou com a família."));
  return resultados;
}

/** Lista, feira e comparação de preço: 85% a 95% do planejado, dentro do que tem. */
function poupador(estado) {
  const aleatorio = criarAleatorio(estado.semente);
  const valorCompras = Math.min(porcentagem(aleatorio.inteiro(85, 95)), Math.max(0, estado.saldoCentavos));
  return [compra("Compras do mês na feira e com lista", valorCompras, aleatorio.inteiro(2, 5), "Comprou na feira, com lista.")];
}

export const ROBOS_DO_MES = Object.freeze({ gastador, equilibrado, poupador });

/**
 * Joga `meses` meses seguidos com o robô e devolve a lista de balanços.
 * Lança erro se algum resultado do robô for recusado pelo contrato.
 */
export function jogarMeses(robo, { semente, meses }) {
  const balancos = [];
  let inicio = iniciarPartida({ semente });
  for (let i = 0; i < meses; i += 1) {
    let mes = iniciarMes(inicio);
    for (const resultado of robo(estadoParaMinijogo(mes))) {
      const aplicado = aplicarResultado(mes, resultado);
      if (!aplicado.ok) throw new Error(`Resultado do robô recusado:\n${aplicado.erros.join("\n")}`);
      mes = aplicado.mes;
    }
    const balanco = fecharMes(mes);
    balancos.push(balanco);
    inicio = inicioDoProximoMes(balanco);
  }
  return balancos;
}
