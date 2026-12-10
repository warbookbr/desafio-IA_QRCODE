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
//
// Com as consequências (etapa 3), o poupador guarda a reserva de verdade
// (guardarNaReserva), o negativo do gastador vira dívida do cartão com juros, a
// saúde de cada um define a energia do mês seguinte e `jogarMeses` aceita
// imprevistos por mês, para mostrar a reserva evitando o cartão.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import {
  aplicarImprevisto,
  aplicarResultado,
  estadoParaMinijogo,
  fecharMes,
  guardarNaReserva,
  iniciarMes,
  iniciarPartida,
  inicioDoProximoMes,
} from "../regras/mes.js";
import { partidasQueCabem } from "../regras/consequencias.js";
import { VALORES_DAS_CONSEQUENCIAS } from "../regras/valores_das_consequencias.js";
import { COMPRAS_PLANEJADAS_CENTAVOS, VALORES_DO_MES } from "../regras/valores_do_mes.js";

// Compras de comida planejadas: o valor e a origem ficam em regras/valores_do_mes.js;
// a reexportação continua aqui porque o conteúdo importa daqui.
export { COMPRAS_PLANEJADAS_CENTAVOS };

/** Reserva que o poupador guarda antes de comprar: 10% da renda ("pague-se primeiro"). */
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

/**
 * Partida de recuperação (como o corredor da feira): não mexe no dinheiro, dá
 * +1 de saúde e custa a energia de uma partida. Os três robôs querem jogar
 * todas as que puderem; quem decide quantas cabem é a energia do mês, que vem
 * da saúde do mês anterior.
 */
export const PARTIDA_DE_RECUPERACAO = Object.freeze({
  minijogo: "recuperacao-do-robo",
  variacaoSaude: 1,
  resumo: "Correu pela feira.",
  custoEnergia: VALORES_DAS_CONSEQUENCIAS.custoEnergiaPartida.valor,
});

function recuperacao() {
  const { minijogo, variacaoSaude, resumo } = PARTIDA_DE_RECUPERACAO;
  return { minijogo, variacaoDinheiroCentavos: 0, variacaoSaude, itens: [], resumo };
}

/** Imprevisto do cenário dos robôs: um eletrodoméstico quebrado, exemplo do Caderno de Educação Financeira do Banco Central. */
export const IMPREVISTO_DOS_ROBOS = Object.freeze({ descricao: "A geladeira quebrou.", valorCentavos: 60000 });

// Cada robô devolve { guardarCentavos, resultados }: quanto guarda na reserva
// antes de comprar e os resultados das compras, na ordem.

/** Compra a cesta inteira, todos os lanches e o passeio, sem olhar o saldo. */
function gastador(_estado, sorteio) {
  return {
    guardarCentavos: 0,
    resultados: [
      cesta(sorteio.precoCestaCentavos, sorteio.precoCestaCentavos),
      ...sorteio.tentacoesCentavos.map(lanche),
      passeio(sorteio.passeioCentavos),
    ],
  };
}

/** Planeja sobre a sobra do mês: a cesta até onde cabe e o passeio só se ainda couber. Recusa os lanches. */
function equilibrado(estado, sorteio) {
  const sobra = Math.max(0, estado.saldoCentavos);
  const compras = Math.min(sorteio.precoCestaCentavos, sobra);
  const resultados = [cesta(compras, sorteio.precoCestaCentavos)];
  if (sobra - compras >= sorteio.passeioCentavos) resultados.push(passeio(sorteio.passeioCentavos));
  return { guardarCentavos: 0, resultados };
}

/** Guarda a reserva antes (até onde o saldo deixa) e compra a cesta até onde o resto cobre. Sem lanches nem passeio. */
function poupador(estado, sorteio) {
  const guardarCentavos = Math.min(RESERVA_DO_POUPADOR_CENTAVOS, Math.max(0, estado.saldoCentavos));
  const disponivel = Math.max(0, estado.saldoCentavos - guardarCentavos);
  return { guardarCentavos, resultados: [cesta(Math.min(sorteio.precoCestaCentavos, disponivel), sorteio.precoCestaCentavos)] };
}

export const ROBOS_DO_MES = Object.freeze({ gastador, equilibrado, poupador });

function exigir(aplicado) {
  if (!aplicado.ok) throw new Error(`Ação do robô recusada:\n${aplicado.erros.join("\n")}`);
  return aplicado.mes;
}

/**
 * Joga `meses` meses seguidos com o robô e devolve a lista de balanços.
 * `saldoInicialCentavos` muda o saldo antes da primeira renda,
 * `dividaInicialCentavos` começa a partida com dívida no cartão, `valores` troca a renda e as contas e `imprevistos` traz um
 * imprevisto por número do mês (`{ 4: IMPREVISTO_DOS_ROBOS }`), que chega depois
 * das compras. Depois das compras, o robô joga as partidas de recuperação que a
 * energia do mês permite, pagando o custo de energia. Lança erro se alguma ação do robô for recusada.
 */
export function jogarMeses(
  robo,
  { semente, meses, saldoInicialCentavos = 0, dividaInicialCentavos = 0, valores = VALORES_DO_MES, imprevistos = {} },
) {
  const balancos = [];
  let inicio = { ...iniciarPartida({ semente }), saldoCentavos: saldoInicialCentavos };
  if (dividaInicialCentavos > 0) inicio = { ...inicio, dividaCartaoCentavos: dividaInicialCentavos, dividaOriginalCentavos: dividaInicialCentavos };
  for (let i = 0; i < meses; i += 1) {
    let mes = iniciarMes(inicio, valores);
    const estado = estadoParaMinijogo(mes);
    const { guardarCentavos, resultados } = robo(estado, sortearMes(estado.semente));
    if (guardarCentavos > 0) mes = exigir(guardarNaReserva(mes, guardarCentavos));
    for (const resultado of resultados) mes = exigir(aplicarResultado(mes, resultado));
    const { custoEnergia } = PARTIDA_DE_RECUPERACAO;
    for (let partida = partidasQueCabem(mes.energia, custoEnergia); partida > 0; partida -= 1) {
      mes = exigir(aplicarResultado(mes, recuperacao(), { custoEnergia }));
    }
    if (Object.hasOwn(imprevistos, mes.mes)) mes = exigir(aplicarImprevisto(mes, { ...imprevistos[mes.mes] }));
    const balanco = fecharMes(mes);
    balancos.push(balanco);
    inicio = inicioDoProximoMes(balanco);
  }
  return balancos;
}
