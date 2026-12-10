// Robôs do mês: jogadores automáticos com semente que jogam vários meses seguidos
// pelas regras do núcleo. São o eval de equilíbrio do mês (testes/robos_do_mes.test.js):
// gastar sem planejar precisa levar ao negativo.
//
// Os três robôs recebem os MESMOS sorteios em cada mês (preço da cesta, tentações
// e um passeio); a diferença vem só da regra de decisão. O gastador compra tudo
// sem olhar o saldo; o equilibrado planeja sobre a sobra do mês; o poupador
// separa uma reserva antes e planeja sobre o resto. A saúde vem da qualidade do
// que cada um comprou: cesta completa faz bem, cesta pela metade não, e cada
// lanche por impulso (ultraprocessado) tira saúde. Parâmetros no plano da etapa 2.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import { aplicarResultado, estadoParaMinijogo, fecharMes, iniciarMes, iniciarPartida, inicioDoProximoMes } from "../regras/mes.js";
import { VALORES_DO_MES } from "../regras/valores_do_mes.js";

/** Compras de comida planejadas da família: 1,5 cesta básica do DIEESE de novembro de 2026 (R$ 849,43). */
export const COMPRAS_PLANEJADAS_CENTAVOS = 127500;

/** Reserva que o poupador separa antes de comprar: 10% da renda. */
export const RESERVA_DO_POUPADOR_CENTAVOS = Math.round(VALORES_DO_MES.renda.valorCentavos / 10);

const ID = "compras-do-robo";

/**
 * Sorteios do mês, iguais para os três robôs: o preço da cesta (de 90% a 125%
 * do planejado), de 3 a 6 lanches por impulso (R$ 40 a R$ 90) e um passeio
 * (R$ 100 a R$ 200).
 */
export function sortearMes(sementeDoMes) {
  const aleatorio = criarAleatorio(sementeDoMes);
  const precoCestaCentavos = Math.round((COMPRAS_PLANEJADAS_CENTAVOS * aleatorio.inteiro(90, 125)) / 100);
  const quantidade = aleatorio.inteiro(3, 6);
  const tentacoesCentavos = Array.from({ length: quantidade }, () => aleatorio.inteiro(4000, 9000));
  const passeioCentavos = aleatorio.inteiro(10000, 20000);
  return { precoCestaCentavos, tentacoesCentavos, passeioCentavos };
}

function resultado(produto, valorCentavos, variacaoSaude, resumo) {
  return {
    minijogo: ID,
    variacaoDinheiroCentavos: valorCentavos === 0 ? 0 : -valorCentavos,
    variacaoSaude,
    itens: valorCentavos === 0 ? [] : [{ produto, quantidade: 1, precoUnitarioCentavos: valorCentavos }],
    resumo,
  };
}

/** Cesta comprada: a saúde vai de -3 (nada) a +3 (cesta completa), pela parte comprada. */
function cesta(pagoCentavos, precoCestaCentavos) {
  const parte = pagoCentavos / precoCestaCentavos;
  const porcento = Math.round(parte * 100);
  return resultado("Cesta do mês", pagoCentavos, Math.round(parte * 6) - 3, `Comprou ${porcento}% da cesta do mês.`);
}

const lanche = (valor) => resultado("Lanche por impulso", valor, -2, "Pediu um lanche por impulso.");
const passeio = (valor) => resultado("Passeio da família", valor, 0, "Passeou com a família.");

/** Compra a cesta inteira, todos os lanches e o passeio, sem olhar o saldo. */
function gastador(_estado, sorteio) {
  return [
    cesta(sorteio.precoCestaCentavos, sorteio.precoCestaCentavos),
    ...sorteio.tentacoesCentavos.map(lanche),
    passeio(sorteio.passeioCentavos),
  ];
}

/** Planeja sobre a sobra do mês: a cesta até onde cabe e o passeio só se ainda couber. Recusa os lanches. */
function equilibrado(estado, sorteio) {
  const sobra = Math.max(0, estado.saldoCentavos);
  const compras = Math.min(sorteio.precoCestaCentavos, sobra);
  const resultados = [cesta(compras, sorteio.precoCestaCentavos)];
  if (sobra - compras >= sorteio.passeioCentavos) resultados.push(passeio(sorteio.passeioCentavos));
  return resultados;
}

/** Separa a reserva antes e compra a cesta até onde o resto cobre. Sem lanches nem passeio. */
function poupador(estado, sorteio) {
  const disponivel = Math.max(0, estado.saldoCentavos - RESERVA_DO_POUPADOR_CENTAVOS);
  return [cesta(Math.min(sorteio.precoCestaCentavos, disponivel), sorteio.precoCestaCentavos)];
}

export const ROBOS_DO_MES = Object.freeze({ gastador, equilibrado, poupador });

/**
 * Joga `meses` meses seguidos com o robô e devolve a lista de balanços.
 * `saldoInicialCentavos` muda o saldo antes da primeira renda (por exemplo, uma
 * dívida) e `valores` troca a renda e as contas. Lança erro se algum resultado
 * do robô for recusado pelo contrato.
 */
export function jogarMeses(robo, { semente, meses, saldoInicialCentavos = 0, valores = VALORES_DO_MES }) {
  const balancos = [];
  let inicio = { ...iniciarPartida({ semente }), saldoCentavos: saldoInicialCentavos };
  for (let i = 0; i < meses; i += 1) {
    let mes = iniciarMes(inicio, valores);
    const estado = estadoParaMinijogo(mes);
    for (const resultado of robo(estado, sortearMes(estado.semente))) {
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
