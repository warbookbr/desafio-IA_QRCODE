// O mês em regras puras: entra a renda, vencem as contas fixas, os resultados
// dos minijogos mexem no saldo e na saúde e o fim do mês vira o balanço, que
// abre o mês seguinte. Tudo devolvido congelado; nada do que entra é alterado.
// As consequências (etapa 3) entram aqui: no começo do mês, os juros do cartão
// e o rendimento da reserva; durante o mês, guardar na reserva, imprevistos e o
// custo de energia das partidas; no fechamento, a reserva cobre o negativo
// antes do cartão. A casa (etapa 4) também: no começo do mês, as vantagens das
// melhorias; durante o mês, comprar melhorias e retirar da reserva. Valores e
// regras nos planos das etapas 2, 3 e 4 do núcleo. O equilíbrio da saúde (etapa
// 5) também: a partida de recuperação (a que gasta energia) só devolve o que o
// mês tirou, e no fechamento a cesta abaixo de 70% da referência tira saúde
// (regras em equilibrio_da_saude.js), sempre dentro do teto de ±20 do mês.
import { ESCALA, LIMITE_VARIACAO_BEM_ESTAR_MES, LIMITE_VARIACAO_SAUDE_MES, TAMANHO_MAXIMO_RESUMO, VERSAO_CONTRATO, validarEstadoDoMes, validarResultado } from "../contrato/index.js";
import { centavos, criarValidacao, inteiro, lista, objeto, texto } from "../contrato/validacao.js";
import { montarBalanco } from "./balanco.js";
import { TIPOS_DE_MINIJOGO } from "./registro.js";
import { bemEstarNoComecoDoMes, somarBemEstar } from "./bem_estar.js";
import { cobrarParcelasDaCasa, compraDeMelhoria, errosDasMelhorias, errosDosParcelamentos, vantagensDaCasa } from "./casa.js";
import {
  CESTA_DE_REFERENCIA_CENTAVOS,
  CESTA_INTEIRA_PONTOS_BASE,
  coberturaEmPontosBase,
  cestaMinimaCentavos,
  ganhoDaRecuperacao,
  parteDaCestaPeloDinheiro,
  saudePelaCesta,
  saudePelaCobertura,
  valorDosItens,
} from "./equilibrio_da_saude.js";
import { cobrarCartao, fecharNegativo, parcelaDoParcelamento, percentual, rendimentoDaReserva } from "./consequencias.js";
import { dificuldadePeloId, valoresDoMesDaDificuldade } from "./dificuldade.js";
import { energiaDasSemanas, SEMANAS_DO_MES } from "./semanas.js";
import { somarSaude } from "./saude.js";
import { VALORES_DAS_CONSEQUENCIAS } from "./valores_das_consequencias.js";
import { BEM_ESTAR_INICIAL, VALORES_DO_BEM_ESTAR } from "./valores_do_bem_estar.js";
import { DIFICULDADE_PADRAO } from "./valores_da_dificuldade.js";
import { ENERGIA_INICIAL, SAUDE_INICIAL } from "./valores_do_mes.js";

const validarInicio = criarValidacao(
  "inicioDoMes",
  objeto({
    mes: inteiro({ minimo: 1 }),
    semente: inteiro(),
    // A dificuldade da partida (núcleo 5); opcional no início, a normal.
    dificuldade: texto({ maximo: 20 }),
    // O saldo que passa de um mês para o outro nunca é negativo: o negativo
    // vira dívida do cartão (dividaCartaoCentavos), que paga juros.
    saldoCentavos: centavos({ minimo: 0 }),
    saude: inteiro(ESCALA),
    energia: inteiro(ESCALA),
    // Bem-estar e coisas quebradas sem conserto (núcleo 5); opcionais no início.
    bemEstar: inteiro(ESCALA),
    quebradosSemConserto: inteiro({ minimo: 0, maximo: VALORES_DO_BEM_ESTAR.quebrado.maximo }),
    reservaCentavos: centavos({ minimo: 0 }),
    dividaCartaoCentavos: centavos({ minimo: 0 }),
    parceladoCentavos: centavos({ minimo: 0 }),
    parcelaCentavos: centavos({ minimo: 0 }),
    dividaOriginalCentavos: centavos({ minimo: 0 }),
    encargosCartaoCentavos: centavos({ minimo: 0 }),
    // Ids das melhorias da casa (catálogo em valores_da_casa.js); opcional no início.
    melhorias: lista(texto({ maximo: 60 }), { maximo: 50 }),
    // Um plano de 12 parcelas por melhoria comprada parcelada (casa.js); opcional no início.
    parcelamentosDaCasa: lista(
      objeto({
        id: texto({ maximo: 60 }),
        precoCentavos: centavos({ minimo: 1 }),
        saldoCentavos: centavos({ minimo: 1 }),
        parcelaCentavos: centavos({ minimo: 1 }),
        parcelasRestantes: inteiro({ minimo: 1, maximo: VALORES_DAS_CONSEQUENCIAS.parcelasDoParcelamento.valor }),
        encargosCentavos: centavos({ minimo: 0 }),
      }),
      { maximo: 50 },
    ),
  }),
);

/** O cartão do início precisa ser coerente; devolve os erros, em português. */
function errosDoCartao({ dividaCartaoCentavos, parceladoCentavos, parcelaCentavos, dividaOriginalCentavos, encargosCartaoCentavos }) {
  const divida = dividaCartaoCentavos + parceladoCentavos;
  const erros = [];
  if (divida === 0 && (dividaOriginalCentavos > 0 || encargosCartaoCentavos > 0 || parcelaCentavos > 0)) {
    erros.push("cartão: sem dívida, a dívida original, os encargos e a parcela precisam ser zero.");
  }
  if (encargosCartaoCentavos > dividaOriginalCentavos) {
    erros.push(`cartão: os encargos (${encargosCartaoCentavos}) passam de 100% da dívida original (${dividaOriginalCentavos}).`);
  }
  if (divida > dividaOriginalCentavos + encargosCartaoCentavos) {
    erros.push(`cartão: a dívida (${divida}) é maior que a dívida original mais os encargos (${dividaOriginalCentavos + encargosCartaoCentavos}).`);
  }
  if (parceladoCentavos > 0 && parcelaCentavos === 0) erros.push("cartão: há parcelado sem parcela.");
  return erros;
}

/** Teto do mês: a soma das variações de saúde aplicadas fica em ±LIMITE_VARIACAO_SAUDE_MES; o que passa é cortado. */
const noTetoDoMes = (variacao) => Math.min(LIMITE_VARIACAO_SAUDE_MES, Math.max(-LIMITE_VARIACAO_SAUDE_MES, variacao));

/** O mesmo teto para o bem-estar (núcleo 5): ±LIMITE_VARIACAO_BEM_ESTAR_MES. */
const noTetoDoBemEstar = (variacao) => Math.min(LIMITE_VARIACAO_BEM_ESTAR_MES, Math.max(-LIMITE_VARIACAO_BEM_ESTAR_MES, variacao));

/**
 * Aplica uma variação a um medidor (saúde ou bem-estar) dentro do teto do mês
 * e da escala de 0 a 100. Só o que entra de fato conta no teto (revisão do PR
 * #20, achado 4): em 100, um +10 não aplica nada e não gasta o teto. Devolve
 * `{ valor, aplicada, doMes }`.
 */
function aplicarNoTeto(atual, variacaoDoMes, pedida, noTeto, somar) {
  const valor = somar(atual, noTeto(variacaoDoMes + pedida) - variacaoDoMes);
  return { valor, aplicada: valor - atual, doMes: variacaoDoMes + valor - atual };
}

const validarGuardar = criarValidacao("valorCentavos", centavos({ minimo: 1 }));
const validarImprevisto = criarValidacao(
  "imprevisto",
  objeto({ descricao: texto({ maximo: TAMANHO_MAXIMO_RESUMO }), valorCentavos: centavos({ minimo: 1 }) }),
);
const validarPedido = criarValidacao("pedido", objeto({ id: texto({ maximo: 60 }), forma: texto({ maximo: 20 }) }));
const validarOpcoes = criarValidacao("opcoes", objeto({ custoEnergia: inteiro(ESCALA), tipo: texto({ maximo: 20 }) }));

const esquemaValor = objeto({ nome: texto({ maximo: 120 }), valorCentavos: centavos({ minimo: 0 }), origem: texto() });
const validarValores = criarValidacao("valoresDoMes", objeto({ renda: esquemaValor, contas: lista(esquemaValor) }));

// Controle de cada mês, fora do objeto congelado (WeakMap: some com o mês).
// Todas as versões de um mês (a de iniciarMes e as de cada aplicarResultado)
// dividem a mesma "cadeia": fechada por fecharMes, com os resultados já
// aplicados. Uma aplicação é identificada pelo próprio objeto do resultado: o
// mesmo objeto não entra duas vezes no mesmo mês (cada partida de um minijogo
// gera um objeto novo, como a cópia que o registro devolve). E cada versão do
// mês recebe um resultado só: o mês segue em linha, sem dois balanços.
const controles = new WeakMap();

function controleDe(mes) {
  return mes !== null && typeof mes === "object" ? controles.get(mes) : undefined;
}

const MES_DESCONHECIDO =
  "Mês desconhecido: use o mês devolvido por iniciarMes ou pela última ação no mês (resultado, reserva, imprevisto ou compra).";
const SO_O_MAIS_RECENTE = "Este mês já recebeu um resultado: use o mês mais recente, o devolvido pela última aplicação.";

/** Congela o objeto e tudo o que ele contém. */
function congelar(valor) {
  if (valor !== null && typeof valor === "object" && !Object.isFrozen(valor)) {
    for (const filho of Object.values(valor)) congelar(filho);
    Object.freeze(valor);
  }
  return valor;
}

function registrar(mes, cadeia) {
  controles.set(mes, { cadeia, usado: false });
  return mes;
}

/**
 * Começo da partida: mês 1, sem dívida, com a saúde, a energia e o bem-estar
 * iniciais, e o saldo, a reserva e a casa da dificuldade (a normal, sem
 * saldo, reserva nem melhorias, se não for dita). Lança RangeError para uma
 * dificuldade desconhecida.
 */
export function iniciarPartida({ semente, dificuldade = DIFICULDADE_PADRAO }) {
  const d = dificuldadePeloId(dificuldade);
  return congelar({
    mes: 1,
    semente,
    dificuldade,
    saldoCentavos: d.saldoInicialCentavos,
    saude: SAUDE_INICIAL,
    energia: ENERGIA_INICIAL,
    bemEstar: BEM_ESTAR_INICIAL,
    quebradosSemConserto: 0,
    reservaCentavos: d.reservaInicialCentavos,
    dividaCartaoCentavos: 0,
    parceladoCentavos: 0,
    parcelaCentavos: 0,
    dividaOriginalCentavos: 0,
    encargosCartaoCentavos: 0,
    melhorias: [...d.melhoriasIniciais],
    parcelamentosDaCasa: [],
  });
}

/**
 * Semente dos sorteios de um mês: mistura a semente da partida com o número do
 * mês (mistura de 32 bits do MurmurHash3), para que cada mês sorteie diferente
 * e a mesma partida repita os mesmos meses.
 */
export function sementeDoMes(semente, mes) {
  let h = Math.imul((semente | 0) ^ Math.imul(mes, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h | 0;
}

/**
 * Começa o mês: a reserva rende, o saldo anterior recebe a renda, paga as
 * contas fixas e o cartão (juros do rotativo e do parcelado, a fatura do
 * rotativo e a parcela; o que não couber vira parcelamento, em
 * consequencias.js, cobrarCartao). Lança RangeError, com mensagem em português, se o início ou os valores
 * (renda e contas em centavos inteiros) forem inválidos.
 */
export function iniciarMes(inicio, valoresDoMes = undefined) {
  const padrao = { dificuldade: DIFICULDADE_PADRAO, melhorias: [], parcelamentosDaCasa: [], bemEstar: BEM_ESTAR_INICIAL, quebradosSemConserto: 0 };
  const validado = validarInicio({ ...padrao, ...inicio });
  if (!validado.ok) throw new RangeError(`Início do mês inválido:\n${validado.erros.join("\n")}`);
  let limiteCartaoCentavos;
  try {
    limiteCartaoCentavos = dificuldadePeloId(validado.valor.dificuldade).limiteCartaoCentavos;
  } catch (erro) {
    throw new RangeError(`Início do mês inválido:\ninicioDoMes.dificuldade: ${erro.message}`, { cause: erro });
  }
  const { mes, semente, dificuldade, saldoCentavos, saude, energia, bemEstar, quebradosSemConserto, reservaCentavos, melhorias, parcelamentosDaCasa, ...cartaoAntes } =
    validado.valor;
  const errosCartao = [...errosDoCartao(cartaoAntes), ...errosDasMelhorias(melhorias), ...errosDosParcelamentos(parcelamentosDaCasa, melhorias)];
  if (errosCartao.length > 0) throw new RangeError(`Início do mês inválido:\n${errosCartao.join("\n")}`);
  // Sem valores dados à mão, a renda da dificuldade e as contas de sempre.
  const valoresValidados = validarValores(valoresDoMes ?? valoresDoMesDaDificuldade(dificuldade));
  if (!valoresValidados.ok) throw new RangeError(`Valores do mês inválidos:\n${valoresValidados.erros.join("\n")}`);
  const valores = valoresValidados.valor;
  const lancamentos = [
    { tipo: "renda", descricao: valores.renda.nome, valorCentavos: valores.renda.valorCentavos },
    ...valores.contas.map((conta) => ({ tipo: "conta", descricao: conta.nome, valorCentavos: -conta.valorCentavos })),
  ];
  // As vantagens das melhorias que já estavam na casa: a economia entra antes do
  // cartão; o bônus de saúde conta no teto de saúde do mês.
  const vantagens = vantagensDaCasa(melhorias);
  lancamentos.push(...vantagens.lancamentos);
  const disponivelCentavos = lancamentos.reduce((saldo, l) => saldo + l.valorCentavos, saldoCentavos);
  if (!Number.isSafeInteger(disponivelCentavos)) {
    throw new RangeError(`Início do mês inválido: o saldo ficaria grande demais para ser exato em centavos (${disponivelCentavos}).`);
  }
  const cartao = cobrarCartao({ disponivelCentavos, ...cartaoAntes });
  const { jurosCartao, jurosParcelado } = VALORES_DAS_CONSEQUENCIAS;
  const pagamentos = [
    [`Juros do cartão (rotativo, ${percentual(jurosCartao.pontosBase)} ao mês)`, cartao.pagoJurosCartaoCentavos],
    ["Pagamento da dívida do cartão", cartao.pagoDividaCartaoCentavos],
    [`Parcela do cartão (parcelamento, ${percentual(jurosParcelado.pontosBase)} ao mês)`, cartao.parcelaPagaCentavos],
  ];
  for (const [descricao, valor] of pagamentos) {
    if (valor > 0) lancamentos.push({ tipo: "cartao", descricao, valorCentavos: -valor });
  }
  // Depois da fatura, as parcelas das melhorias, cada plano com as suas. A
  // parcela que o saldo não cobre fica na fatura: vai para o parcelamento da
  // fatura (etapa 3), como dívida nova, refeito em 12 parcelas.
  const pagoFatura = cartao.pagoJurosCartaoCentavos + cartao.pagoDividaCartaoCentavos + cartao.parcelaPagaCentavos;
  const casa = cobrarParcelasDaCasa(parcelamentosDaCasa, disponivelCentavos - pagoFatura);
  lancamentos.push(...casa.lancamentos);
  const naoPaga = casa.naoPagasCentavos;
  const parceladoDepois = cartao.parceladoCentavos + naoPaga;
  const saudeComCasa = somarSaude(saude, vantagens.saude);
  const energiaComCasa = Math.min(ESCALA.maximo, energia + vantagens.energia);
  const rendimentoReservaCentavos = rendimentoDaReserva(reservaCentavos);
  const reservaDepois = reservaCentavos + rendimentoReservaCentavos;
  const saldoDepois = lancamentos.reduce((saldo, l) => saldo + l.valorCentavos, saldoCentavos);
  if (!Number.isSafeInteger(saldoDepois) || !Number.isSafeInteger(reservaDepois)) {
    throw new RangeError(`Início do mês inválido: o saldo ficaria grande demais para ser exato em centavos (${saldoDepois}).`);
  }
  // O bem-estar do começo do mês, pelo estado que chegou (antes de pagar o
  // cartão): a volta para 60, a mesa, a dívida e as coisas quebradas, dentro do teto do mês.
  const comeco = bemEstarNoComecoDoMes({ bemEstar, melhorias, parcelamentosDaCasa, quebradosSemConserto, ...cartaoAntes });
  const bemEstarDepois = somarBemEstar(bemEstar, noTetoDoBemEstar(comeco.total));
  // A energia do mês chega em 4 parcelas, uma por semana (semanas.js).
  const energiaPorSemana = energiaDasSemanas(energiaComCasa);
  return registrar(congelar({
    mes,
    semente,
    dificuldade,
    limiteCartaoCentavos,
    semana: 1,
    saldoInicialCentavos: saldoCentavos,
    saldoCentavos: saldoDepois,
    saudeInicial: saude,
    saude: saudeComCasa,
    energiaDoMes: energiaComCasa,
    energiaPorSemana,
    energia: energiaPorSemana[0],
    energiaGasta: 0,
    bemEstarInicial: bemEstar,
    bemEstar: bemEstarDepois,
    // Como na saúde, só o aplicado de fato conta no teto do mês.
    variacaoBemEstarDoMes: bemEstarDepois - bemEstar,
    bemEstarNoComecoDoMes: { tendencia: comeco.tendencia, casa: comeco.casa, divida: comeco.divida, quebrados: comeco.quebrados },
    bemEstarNoComecoAplicado: bemEstarDepois - bemEstar,
    quebradosSemConserto,
    reservaInicialCentavos: reservaCentavos,
    rendimentoReservaCentavos,
    reservaCentavos: reservaDepois,
    guardadoNaReservaCentavos: 0,
    jurosCartaoCentavos: cartao.jurosCartaoCentavos,
    faturaCartaoCentavos: cartaoAntes.dividaCartaoCentavos + cartao.jurosCartaoCentavos,
    jurosParceladoCentavos: cartao.jurosParceladoCentavos,
    parcelaPagaCentavos: cartao.parcelaPagaCentavos,
    pagoAoCartaoCentavos: pagoFatura + casa.pagasCentavos,
    parceladoNoMesCentavos: cartao.parceladoNoMesCentavos + naoPaga,
    parceladoCentavos: parceladoDepois,
    parcelaCentavos: naoPaga > 0 ? parcelaDoParcelamento(parceladoDepois) : cartao.parcelaCentavos,
    dividaOriginalCentavos: cartao.dividaOriginalCentavos + naoPaga,
    encargosCartaoCentavos: cartao.encargosCartaoCentavos,
    renda: { nome: valores.renda.nome, valorCentavos: valores.renda.valorCentavos },
    contas: valores.contas.map(({ nome, valorCentavos }) => ({ nome, valorCentavos })),
    lancamentos,
    resultados: [],
    // Tarefas da casa (mundo 2a.2: cortar a grama): gastam energia e dão bem-estar, sem dinheiro e sem contar como minijogo.
    tarefas: [],
    // Só o bônus aplicado de fato conta no teto do mês (com saúde 100, nada).
    variacaoSaudeDoMes: saudeComCasa - saude,
    // A recuperação não passa da saúde do começo do mês com o bônus da casa.
    saudeMaximaDaRecuperacao: saudeComCasa,
    saudeCortadaPelaRecuperacao: 0,
    comidaCompradaCentavos: 0,
    // A cobertura da lista informada pelas compras (null se nenhuma informou) e
    // a comida das compras sem cobertura, que entra pelo dinheiro.
    coberturaDaCestaPontosBase: null,
    comidaSemCoberturaCentavos: 0,
    melhorias,
    melhoriasCompradas: [],
    vantagensDaCasa: { economiaCentavos: vantagens.economiaCentavos, saude: saudeComCasa - saude, energia: energiaComCasa - energia },
    parcelamentosDaCasa: casa.planos,
    jurosDaCasaCentavos: casa.jurosCentavos,
    parcelasDaCasaPagasCentavos: casa.pagasCentavos,
    parcelasDaCasaNaoPagasCentavos: naoPaga,
    retiradoDaReservaCentavos: 0,
  }), { fechado: false, aplicados: new WeakSet() });
}

/** Estado que o núcleo entrega ao minijogo, no formato do contrato (validado e congelado). */
export function estadoParaMinijogo(mes) {
  const validado = validarEstadoDoMes({
    versaoContrato: VERSAO_CONTRATO,
    mes: mes.mes,
    semente: sementeDoMes(mes.semente, mes.mes),
    saldoCentavos: mes.saldoCentavos,
    saude: mes.saude,
    energia: mes.energia,
    bemEstar: mes.bemEstar,
    semana: mes.semana,
  });
  if (!validado.ok) throw new RangeError(`Estado do mês inválido:\n${validado.erros.join("\n")}`);
  return validado.valor;
}

/**
 * Confere se o mês pode receber mais uma ação (resultado, reserva ou
 * imprevisto): ele precisa ser conhecido, aberto e a versão mais recente, e o
 * objeto da ação não pode ter sido aplicado antes. Devolve o controle ou os erros.
 */
function conferirAcao(mes, acao) {
  const controle = controleDe(mes);
  if (!controle) return { erros: [MES_DESCONHECIDO] };
  if (controle.cadeia.fechado) {
    return { erros: [`O mês ${mes.mes} já foi fechado: o que acontece agora precisa ir para o mês seguinte.`] };
  }
  if (controle.usado) return { erros: [SO_O_MAIS_RECENTE] };
  if (acao !== null && typeof acao === "object" && controle.cadeia.aplicados.has(acao)) {
    return { erros: [`Isto já foi aplicado no mês ${mes.mes}; cada partida ou imprevisto conta uma vez só.`] };
  }
  return { controle };
}

const NOMES_DOS_VALORES = Object.freeze({
  saldoCentavos: "O saldo",
  reservaCentavos: "A reserva",
  guardadoNaReservaCentavos: "O guardado na reserva",
  retiradoDaReservaCentavos: "O retirado da reserva",
  dividaOriginalCentavos: "A dívida original do cartão",
});

/**
 * Segue a linha do mês: confere que todo valor em centavos que muda continua
 * um inteiro exato, marca a versão como usada e devolve a nova, congelada.
 */
function avancar(mes, controle, acao, mudanca) {
  for (const [campo, valor] of Object.entries(mudanca)) {
    if (campo.endsWith("Centavos") && !Number.isSafeInteger(valor)) {
      const nome = NOMES_DOS_VALORES[campo] ?? `O valor ${campo}`;
      return { ok: false, erros: [`${nome} ficaria grande demais para ser exato em centavos (${valor}).`] };
    }
  }
  controle.usado = true;
  if (acao !== null && typeof acao === "object") controle.cadeia.aplicados.add(acao);
  return { ok: true, mes: registrar(congelar({ ...mes, ...mudanca }), controle.cadeia) };
}


/**
 * Aplica o resultado de um minijogo ao mês. Devolve `{ ok: true, mes }` com o
 * mês novo ou `{ ok: false, erros }`; com `ok: false` o mês não muda.
 * `opcoes.custoEnergia` (de 0 a 100, padrão 0) é a energia que a partida gasta;
 * se a energia do mês não cobre, o resultado é recusado. `opcoes.tipo` é o
 * tipo do minijogo no registro ("compras", o padrão, ou "recuperacao"; o
 * registro devolve o tipo junto com o resultado). A partida de recuperação só
 * devolve o que o mês tirou: o ganho de saúde dela não passa da saúde do
 * começo do mês com o bônus da casa (`saudeMaximaDaRecuperacao`); o corte
 * aparece em `saudeCortadaPelaRecuperacao`. Só as compras contam na comida do
 * mês: o valor dos itens, até o que saiu do dinheiro (item sem pagamento não conta).
 */
export function aplicarResultado(mes, resultado, opcoes = {}) {
  const { controle, erros } = conferirAcao(mes, resultado);
  if (!controle) return { ok: false, erros };
  const validado = validarResultado(resultado);
  if (!validado.ok) return { ok: false, erros: validado.erros };
  const opcoesValidadas = validarOpcoes({ custoEnergia: 0, tipo: "compras", ...opcoes });
  if (!opcoesValidadas.ok) return { ok: false, erros: opcoesValidadas.erros };
  const { custoEnergia, tipo } = opcoesValidadas.valor;
  if (!TIPOS_DE_MINIJOGO.includes(tipo)) {
    return { ok: false, erros: [`opcoes.tipo: precisa ser "compras" ou "recuperacao"; recebi ${JSON.stringify(tipo)}.`] };
  }
  if (custoEnergia > mes.energia) {
    return {
      ok: false,
      erros: [`Sem energia para esta partida: ela custa ${custoEnergia} e restam ${mes.energia} na semana ${mes.semana} do mês ${mes.mes}.`],
    };
  }
  const { minijogo, variacaoDinheiroCentavos, variacaoSaude, itens, resumo } = validado.valor;
  // Pelo tipo do registro (revisão do PR #20, achado 11), não pelo custo de energia.
  const recuperacao = tipo === "recuperacao";
  const comida = recuperacao ? 0 : Math.min(valorDosItens(itens), Math.max(0, -variacaoDinheiroCentavos));
  const cobertura = recuperacao ? undefined : validado.valor.coberturaDaCesta;
  const pedida = recuperacao ? ganhoDaRecuperacao(mes.saude, mes.saudeMaximaDaRecuperacao, variacaoSaude) : variacaoSaude;
  const saude = aplicarNoTeto(mes.saude, mes.variacaoSaudeDoMes, pedida, noTetoDoMes, somarSaude);
  // Bem-estar (núcleo 5): o campo é opcional no contrato e vale 0 se faltar.
  const variacaoBemEstar = validado.valor.variacaoBemEstar ?? 0;
  const bemEstar = aplicarNoTeto(mes.bemEstar, mes.variacaoBemEstarDoMes, variacaoBemEstar, noTetoDoBemEstar, somarBemEstar);
  const variacaoSaudeAplicada = saude.aplicada;
  const variacaoBemEstarAplicada = bemEstar.aplicada;
  return avancar(mes, controle, resultado, {
    saldoCentavos: mes.saldoCentavos + variacaoDinheiroCentavos,
    saude: saude.valor,
    energia: mes.energia - custoEnergia,
    energiaGasta: mes.energiaGasta + custoEnergia,
    variacaoSaudeDoMes: saude.doMes,
    bemEstar: bemEstar.valor,
    variacaoBemEstarDoMes: bemEstar.doMes,
    saudeCortadaPelaRecuperacao: mes.saudeCortadaPelaRecuperacao + (variacaoSaude - pedida),
    comidaCompradaCentavos: mes.comidaCompradaCentavos + comida,
    coberturaDaCestaPontosBase:
      cobertura === undefined ? mes.coberturaDaCestaPontosBase : (mes.coberturaDaCestaPontosBase ?? 0) + coberturaEmPontosBase(cobertura),
    comidaSemCoberturaCentavos: mes.comidaSemCoberturaCentavos + (cobertura === undefined ? comida : 0),
    lancamentos: [...mes.lancamentos, { tipo: "minijogo", descricao: resumo, valorCentavos: variacaoDinheiroCentavos }],
    resultados: [
      ...mes.resultados,
      { minijogo, tipo, semana: mes.semana, variacaoDinheiroCentavos, variacaoSaude, variacaoSaudeAplicada, variacaoBemEstar, variacaoBemEstarAplicada, recuperacao, resumo },
    ],
  });
}

/**
 * Uma tarefa da casa (mundo 2a.2: cortar a grama): gasta `energia` e pede
 * `bemEstar`, que passa pelo teto do mês como o dos minijogos. Não mexe no
 * dinheiro nem entra em `lancamentos` ou `resultados`: fica em `tarefas`, com
 * o ganho aplicado de fato. Devolve `{ ok: true, mes }` ou `{ ok: false, erros }`.
 */
export function aplicarTarefa(mes, { nome, energia, bemEstar }) {
  const { controle, erros } = conferirAcao(mes, null);
  if (!controle) return { ok: false, erros };
  if (typeof nome !== "string" || !Number.isInteger(energia) || energia < 0 || !Number.isInteger(bemEstar) || bemEstar < 0) {
    return { ok: false, erros: ["tarefa: precisa ter o nome e a energia e o bem-estar inteiros a partir de 0."] };
  }
  if (energia > mes.energia) {
    return { ok: false, erros: [`Sem energia para esta tarefa: ela custa ${energia} e restam ${mes.energia} na semana ${mes.semana} do mês ${mes.mes}.`] };
  }
  const ganho = aplicarNoTeto(mes.bemEstar, mes.variacaoBemEstarDoMes, bemEstar, noTetoDoBemEstar, somarBemEstar);
  return avancar(mes, controle, null, {
    energia: mes.energia - energia,
    energiaGasta: mes.energiaGasta + energia,
    bemEstar: ganho.valor,
    variacaoBemEstarDoMes: ganho.doMes,
    tarefas: [...mes.tarefas, { nome, semana: mes.semana, energia, bemEstarPedido: bemEstar, bemEstarAplicado: ganho.aplicada }],
  });
}

/** O bem-estar que uma tarefa daria agora, depois do teto do mês (0 quando o mês já chegou ao máximo). */
export function bemEstarDaTarefa(mes, bemEstar) {
  return aplicarNoTeto(mes.bemEstar, mes.variacaoBemEstarDoMes, bemEstar, noTetoDoBemEstar, somarBemEstar).aplicada;
}

/**
 * Avança o mês para a semana seguinte: a energia da semana nova soma à que
 * sobrou (semanas.js). Na semana 4 não há próxima: o fim do mês é `fecharMes`.
 * Devolve `{ ok: true, mes }` ou `{ ok: false, erros }`, sem mudar o mês.
 */
export function avancarSemana(mes) {
  const { controle, erros } = conferirAcao(mes, null);
  if (!controle) return { ok: false, erros };
  if (mes.semana >= SEMANAS_DO_MES) {
    return { ok: false, erros: [`O mês ${mes.mes} já está na semana ${SEMANAS_DO_MES}, a última: feche o mês para ver o balanço.`] };
  }
  return avancar(mes, controle, null, { semana: mes.semana + 1, energia: mes.energia + mes.energiaPorSemana[mes.semana] });
}

/**
 * Guarda dinheiro do saldo na reserva de emergência. O valor é um inteiro de
 * centavos a partir de 1 e não passa do saldo (não se guarda o que não se tem).
 * Devolve `{ ok: true, mes }` ou `{ ok: false, erros }`, sem mudar o mês.
 */
export function guardarNaReserva(mes, valorCentavos) {
  const { controle, erros } = conferirAcao(mes, null);
  if (!controle) return { ok: false, erros };
  const validado = validarGuardar(valorCentavos);
  if (!validado.ok) return { ok: false, erros: validado.erros };
  const valor = validado.valor;
  if (valor > mes.saldoCentavos) {
    return { ok: false, erros: [`valorCentavos: não dá para guardar mais que o saldo do mês (${mes.saldoCentavos}); recebi ${valor}.`] };
  }
  return avancar(mes, controle, null, {
    saldoCentavos: mes.saldoCentavos - valor,
    reservaCentavos: mes.reservaCentavos + valor,
    guardadoNaReservaCentavos: mes.guardadoNaReservaCentavos + valor,
    lancamentos: [...mes.lancamentos, { tipo: "reserva", descricao: "Guardado na reserva de emergência", valorCentavos: -valor }],
  });
}

/**
 * Tira dinheiro da reserva de emergência e põe no saldo, por vontade do
 * jogador (para pagar uma melhoria à vista, por exemplo). Sem custo: o
 * rendimento do mês já foi pago no começo. O valor é um inteiro de centavos a
 * partir de 1 e não passa da reserva. Devolve `{ ok: true, mes }` ou
 * `{ ok: false, erros }`, sem mudar o mês.
 */
export function retirarDaReserva(mes, valorCentavos) {
  const { controle, erros } = conferirAcao(mes, null);
  if (!controle) return { ok: false, erros };
  const validado = validarGuardar(valorCentavos);
  if (!validado.ok) return { ok: false, erros: validado.erros };
  const valor = validado.valor;
  if (valor > mes.reservaCentavos) {
    return { ok: false, erros: [`valorCentavos: não dá para tirar mais que a reserva (${mes.reservaCentavos}); recebi ${valor}.`] };
  }
  return avancar(mes, controle, null, {
    saldoCentavos: mes.saldoCentavos + valor,
    reservaCentavos: mes.reservaCentavos - valor,
    retiradoDaReservaCentavos: mes.retiradoDaReservaCentavos + valor,
    lancamentos: [...mes.lancamentos, { tipo: "reserva", descricao: "Retirado da reserva de emergência", valorCentavos: valor }],
  });
}

/**
 * Compra uma melhoria da casa: `pedido` é `{ id, forma }`, com o id do
 * catálogo e a forma `"a_vista"` (sai do saldo, que precisa cobrir o preço) ou
 * `"parcelado"` (vai para o parcelado do cartão, com juros a partir do mês
 * seguinte). A vantagem vale do mês seguinte em diante. Devolve
 * `{ ok: true, mes }` ou `{ ok: false, erros }`, sem mudar o mês.
 */
export function comprarMelhoria(mes, pedido) {
  const { controle, erros } = conferirAcao(mes, null);
  if (!controle) return { ok: false, erros };
  const validado = validarPedido(pedido);
  if (!validado.ok) return { ok: false, erros: validado.erros };
  const compra = compraDeMelhoria(mes, validado.valor);
  if (compra.erros) return { ok: false, erros: compra.erros };
  return avancar(mes, controle, null, compra.mudanca);
}

/**
 * Aplica um imprevisto `{ descricao, valorCentavos }`: uma despesa que sai do
 * saldo. Se o saldo não cobre, o fechamento usa a reserva antes do cartão.
 * Devolve `{ ok: true, mes }` ou `{ ok: false, erros }`, sem mudar o mês.
 */
export function aplicarImprevisto(mes, imprevisto) {
  const { controle, erros } = conferirAcao(mes, imprevisto);
  if (!controle) return { ok: false, erros };
  const validado = validarImprevisto(imprevisto);
  if (!validado.ok) return { ok: false, erros: validado.erros };
  const { descricao, valorCentavos } = validado.valor;
  return avancar(mes, controle, imprevisto, {
    saldoCentavos: mes.saldoCentavos - valorCentavos,
    lancamentos: [...mes.lancamentos, { tipo: "imprevisto", descricao, valorCentavos: -valorCentavos }],
  });
}

/**
 * Fecha o mês e devolve o balanço (formato em balanco.js), com o fechamento:
 * se o saldo é negativo, a reserva cobre primeiro e o resto vai para o cartão;
 * e a cesta do mês abaixo da parte mínima tira saúde (`cestaDoMes` no balanço).
 * Depois disso, o mês (todas as versões dele) recusa resultados. Fechar de novo
 * devolve o mesmo balanço. Lança erro para um mês desconhecido ou que não é o mais recente.
 */
export function fecharMes(mes) {
  const controle = controleDe(mes);
  if (!controle) throw new Error(MES_DESCONHECIDO);
  if (controle.usado) throw new Error(SO_O_MAIS_RECENTE);
  controle.cadeia.fechado = true;
  // A cesta do mês: abaixo da parte mínima, a saúde cai, dentro do teto do mês.
  // Se alguma compra informou a cobertura da lista, a cesta é medida por ela
  // (somada à parte que as outras compras pagaram); senão, pelo dinheiro.
  const porCobertura = mes.coberturaDaCestaPontosBase !== null;
  const parte = porCobertura
    ? Math.min(CESTA_INTEIRA_PONTOS_BASE, mes.coberturaDaCestaPontosBase + parteDaCestaPeloDinheiro(mes.comidaSemCoberturaCentavos))
    : parteDaCestaPeloDinheiro(mes.comidaCompradaCentavos);
  const pedidaPelaCesta = porCobertura ? saudePelaCobertura(parte) : saudePelaCesta(mes.comidaCompradaCentavos);
  const pelaCesta = aplicarNoTeto(mes.saude, mes.variacaoSaudeDoMes, pedidaPelaCesta, noTetoDoMes, somarSaude);
  const aplicadaPelaCesta = pelaCesta.aplicada;
  const cesta = {
    medida: porCobertura ? "cobertura" : "dinheiro",
    compradaCentavos: mes.comidaCompradaCentavos,
    referenciaCentavos: CESTA_DE_REFERENCIA_CENTAVOS,
    minimaCentavos: cestaMinimaCentavos(),
    coberturaPontosBase: mes.coberturaDaCestaPontosBase,
    partePontosBase: parte,
    saudePedida: pedidaPelaCesta,
    saude: aplicadaPelaCesta,
  };
  const fechado = { ...mes, saude: pelaCesta.valor, variacaoSaudeDoMes: pelaCesta.doMes };
  return congelar(montarBalanco(fechado, fecharNegativo(fechado), cesta));
}

/**
 * Início do mês seguinte a partir do balanço: herda o saldo que sobrou (nunca
 * negativo), a saúde, a reserva e a dívida do cartão; a energia vem da faixa de saúde.
 */
export function inicioDoProximoMes(balanco) {
  return congelar({
    mes: balanco.mes + 1,
    semente: balanco.semente,
    dificuldade: balanco.dificuldade,
    saldoCentavos: balanco.saldoSeguinteCentavos,
    saude: balanco.saudeFinal,
    energia: balanco.energiaDoProximoMes,
    bemEstar: balanco.bemEstarFinal,
    quebradosSemConserto: balanco.quebradosSemConserto,
    reservaCentavos: balanco.reservaFinalCentavos,
    dividaCartaoCentavos: balanco.foiParaOCartaoCentavos,
    parceladoCentavos: balanco.parceladoCentavos,
    parcelaCentavos: balanco.parcelaCentavos,
    // A dívida nova do fechamento é valor original para o teto de encargos.
    dividaOriginalCentavos: balanco.dividaOriginalCentavos + balanco.foiParaOCartaoCentavos,
    encargosCartaoCentavos: balanco.encargosCartaoCentavos,
    melhorias: balanco.melhorias,
    parcelamentosDaCasa: balanco.parcelamentosDaCasa,
  });
}
