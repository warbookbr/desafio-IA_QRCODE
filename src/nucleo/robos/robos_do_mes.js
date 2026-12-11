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
//
// Com a casa (etapa 4), o robô também recebe a casa (reserva e melhorias) e pode
// devolver ações da casa (retirar da reserva e comprar melhorias), feitas depois
// de guardar e antes das compras; os robôs da casa ficam em robos_da_casa.js.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import {
  aplicarImprevisto,
  aplicarResultado,
  avancarSemana,
  comprarMelhoria,
  estadoParaMinijogo,
  fecharMes,
  guardarNaReserva,
  iniciarMes,
  iniciarPartida,
  inicioDoProximoMes,
  retirarDaReserva,
  sementeDoMes,
} from "../regras/mes.js";
import { partidasQueCabem } from "../regras/consequencias.js";
import { limiteDisponivelCentavos } from "../regras/dificuldade.js";
import { SEMANAS_DO_MES } from "../regras/semanas.js";
import { VALORES_DAS_CONSEQUENCIAS } from "../regras/valores_das_consequencias.js";
import { COMPRAS_PLANEJADAS_CENTAVOS, VALORES_DO_MES } from "../regras/valores_do_mes.js";

// Compras de comida planejadas: o valor e a origem ficam em regras/valores_do_mes.js;
// a reexportação continua aqui porque o conteúdo importa daqui.
export { COMPRAS_PLANEJADAS_CENTAVOS };

/** Reserva que o poupador guarda antes de comprar: 10% da renda ("pague-se primeiro"), em cada dificuldade. */
export const reservaDoPoupador = (rendaCentavos) => Math.round(rendaCentavos / 10);

/** A reserva do poupador na dificuldade normal (renda de R$ 3.000,00): R$ 300,00. */
export const RESERVA_DO_POUPADOR_CENTAVOS = reservaDoPoupador(VALORES_DO_MES.renda.valorCentavos);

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

function resultado(produto, valorCentavos, variacaoSaude, resumo, variacaoBemEstar = 0) {
  return {
    minijogo: ID,
    variacaoDinheiroCentavos: valorCentavos === 0 ? 0 : -valorCentavos,
    variacaoSaude,
    ...(variacaoBemEstar === 0 ? {} : { variacaoBemEstar }),
    itens: valorCentavos === 0 ? [] : [{ produto, quantidade: 1, precoUnitarioCentavos: valorCentavos }],
    resumo,
  };
}

/** Cesta comprada: a saúde vai de -3 (nada) a +3 (cesta completa), pela parte comprada. */
export function cesta(pagoCentavos, precoCestaCentavos) {
  const parte = pagoCentavos / precoCestaCentavos;
  const porcento = Math.round(parte * 100);
  return resultado("Cesta do mês", pagoCentavos, Math.round(parte * 6) - 3, `Comprou ${porcento}% da cesta do mês.`);
}

const lanche = (valor) => resultado("Lanche por impulso", valor, -2, "Pediu um lanche por impulso.");
/** Lazer: o passeio dá bem-estar (núcleo 5). */
export const BEM_ESTAR_DO_PASSEIO = 2;
const passeio = (valor) => resultado("Passeio da família", valor, 0, "Passeou com a família.", BEM_ESTAR_DO_PASSEIO);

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

/** Imprevistos de mesmo valor para quando a geladeira quebrada não cabe (geladeira nova, na garantia). */
export const IMPREVISTOS_NO_LUGAR_DA_GELADEIRA = Object.freeze(
  [
    { descricao: "O telhado precisou de conserto.", valorCentavos: 60000 },
    { descricao: "Remédio que o posto de saúde não tinha.", valorCentavos: 60000 },
    { descricao: "O celular de trabalho quebrou.", valorCentavos: 60000 },
  ].map((i) => Object.freeze(i)),
);

/** Meses em que uma geladeira comprada não quebra: a garantia comum de fábrica, de um ano. */
export const GARANTIA_DA_GELADEIRA_MESES = 12;

/**
 * O imprevisto que de fato acontece no mês: "a geladeira quebrou" não cai em
 * quem comprou a geladeira há menos de 12 meses; no lugar, um dos outros, de
 * forma determinística pela semente do mês. `compradasNoMes` é `{ id: mês }`.
 */
export function imprevistoDoMes(imprevisto, { semente, mes, compradasNoMes }) {
  const compra = compradasNoMes["ancora-geladeira"];
  const naGarantia = compra !== undefined && mes - compra < GARANTIA_DA_GELADEIRA_MESES;
  if (imprevisto.descricao !== IMPREVISTO_DOS_ROBOS.descricao || !naGarantia) return { ...imprevisto };
  const opcoes = IMPREVISTOS_NO_LUGAR_DA_GELADEIRA;
  return { ...opcoes[Math.abs(sementeDoMes(semente, mes)) % opcoes.length] };
}

// Cada robô recebe (estado do minijogo, sorteio do mês, casa) e devolve
// { guardarCentavos, resultados, acoesDaCasa? }: quanto guarda na reserva antes
// de comprar, os resultados das compras, na ordem, e as ações da casa
// ({ retirarCentavos } ou { comprar: { id, forma } }). A casa é
// { reservaCentavos, melhorias, rendaCentavos, limiteDisponivelCentavos }, no
// começo do mês (a renda e o limite são os da dificuldade, núcleo 5).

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
function poupador(estado, sorteio, casa) {
  const guardarCentavos = Math.min(reservaDoPoupador(casa.rendaCentavos), Math.max(0, estado.saldoCentavos));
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
 * `dificuldade` (padrão a normal) dá o saldo, a reserva e a casa iniciais, a
 * renda e o limite do cartão (núcleo 5); `saldoInicialCentavos` muda o saldo antes da primeira renda,
 * `dividaInicialCentavos` começa a partida com dívida no cartão, `valores` troca a renda e as contas da dificuldade e `imprevistos` traz um
 * imprevisto por número do mês (`{ 4: IMPREVISTO_DOS_ROBOS }`), que chega depois
 * das compras, na semana 4 (a geladeira na garantia não quebra: imprevistoDoMes). As compras e as ações da casa são na semana 1;
 * depois, em cada semana, o robô joga as partidas de recuperação que a energia acumulada permite, pagando o custo de energia; com `comRecuperacao: false`,
 * não joga (o eval da casa usa para medir a saúde que vem só do dinheiro). Lança erro se alguma ação do robô for recusada.
 */
export function jogarMeses(
  robo,
  { semente, meses, dificuldade, saldoInicialCentavos, dividaInicialCentavos = 0, valores, imprevistos = {}, comRecuperacao = true },
) {
  const balancos = [];
  const compradasNoMes = {};
  let inicio = iniciarPartida({ semente, dificuldade });
  if (saldoInicialCentavos !== undefined) inicio = { ...inicio, saldoCentavos: saldoInicialCentavos };
  if (dividaInicialCentavos > 0) inicio = { ...inicio, dividaCartaoCentavos: dividaInicialCentavos, dividaOriginalCentavos: dividaInicialCentavos };
  for (let i = 0; i < meses; i += 1) {
    let mes = iniciarMes(inicio, valores);
    const estado = estadoParaMinijogo(mes);
    const casa = {
      reservaCentavos: mes.reservaCentavos,
      melhorias: mes.melhorias,
      rendaCentavos: mes.renda.valorCentavos,
      limiteDisponivelCentavos: limiteDisponivelCentavos(mes),
    };
    const { guardarCentavos, resultados, acoesDaCasa = [] } = robo(estado, sortearMes(estado.semente), casa);
    if (guardarCentavos > 0) mes = exigir(guardarNaReserva(mes, guardarCentavos));
    for (const acao of acoesDaCasa) {
      mes = exigir(acao.comprar ? comprarMelhoria(mes, { ...acao.comprar }) : retirarDaReserva(mes, acao.retirarCentavos));
    }
    for (const resultado of resultados) mes = exigir(aplicarResultado(mes, resultado));
    // As semanas: em cada uma, as partidas que a energia acumulada permite.
    const { custoEnergia } = PARTIDA_DE_RECUPERACAO;
    for (;;) {
      for (let partida = comRecuperacao ? partidasQueCabem(mes.energia, custoEnergia) : 0; partida > 0; partida -= 1) {
        mes = exigir(aplicarResultado(mes, recuperacao(), { custoEnergia, tipo: "recuperacao" }));
      }
      if (mes.semana === SEMANAS_DO_MES) break;
      mes = exigir(avancarSemana(mes));
    }
    for (const compra of mes.melhoriasCompradas) compradasNoMes[compra.id] = mes.mes;
    if (Object.hasOwn(imprevistos, mes.mes)) {
      mes = exigir(aplicarImprevisto(mes, imprevistoDoMes(imprevistos[mes.mes], { semente, mes: mes.mes, compradasNoMes })));
    }
    const balanco = fecharMes(mes);
    balancos.push(balanco);
    inicio = inicioDoProximoMes(balanco);
  }
  return balancos;
}
