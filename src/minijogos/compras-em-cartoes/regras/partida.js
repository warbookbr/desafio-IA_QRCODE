// A partida da compra em cartões: recebe o estado do mês (contrato), monta a
// lista com a semente dele, registra a escolha de cada item (ou o pulo), avalia
// a compra (gasto, estouro do orçamento, saúde pelo grupo NOVA e estrelas) e
// devolve o resultado do contrato. Nenhuma escolha é bloqueada pelo orçamento:
// o estouro aparece na avaliação e no resumo. Tudo o que sai é congelado.
// Dinheiro em centavos inteiros. JavaScript puro, sem DOM.
import { LIMITE_VARIACAO_SAUDE, validarEstadoDoMes, validarResultado } from "../../../nucleo/contrato/index.js";
import { centavos, criarValidacao } from "../../../nucleo/contrato/validacao.js";
import { explicarEscolha, formatarReais } from "./explicacoes.js";
import { montarLista, orcamentoSugerido } from "./lista.js";

/** Identificador do minijogo no contrato: o nome da pasta. */
export const ID_MINIJOGO = "compras-em-cartoes";

/** Teto dos ultraprocessados para a estrela, em % do gasto em comida (inclusive). */
export const PORCENTO_MAXIMO_ULTRAPROCESSADOS = 20;

/** Pontos de saúde de um item de comida pelo grupo NOVA do escolhido. */
export const PONTOS_DE_SAUDE = Object.freeze({ in_natura: 1, ingrediente_culinario: 1, processado: 0, ultraprocessado: -1 });
/** Item de comida pulado: faltou comida em casa. */
export const PONTOS_ITEM_PULADO = -1;

const validarOrcamento = criarValidacao("orcamentoCentavos", centavos({ minimo: 0 }));

/**
 * Cria a partida. Devolve `{ ok: true, partida }` ou `{ ok: false, erros }` com as
 * mensagens do contrato. Sem `orcamentoCentavos`, usa o orçamento sugerido da lista.
 * `lojaSemPromocao` monta a mesma lista sem nenhuma promoção (controle do eval).
 */
export function criarPartida(estadoDoMes, { orcamentoCentavos, lojaSemPromocao = false } = {}) {
  const estado = validarEstadoDoMes(estadoDoMes);
  if (!estado.ok) return { ok: false, erros: estado.erros };
  const lista = montarLista(estado.valor.semente, { lojaSemPromocao });
  let orcamento = orcamentoSugerido(lista);
  if (orcamentoCentavos !== undefined) {
    const validado = validarOrcamento(orcamentoCentavos);
    if (!validado.ok) return { ok: false, erros: validado.erros };
    orcamento = validado.valor;
  }
  const partida = Object.freeze({
    estado: estado.valor,
    lista,
    orcamentoCentavos: orcamento,
    escolhas: Object.freeze(lista.itens.map(() => null)),
  });
  return { ok: true, partida };
}

/** Escolhe o cartão `indiceCartao` do item `indiceItem` (`null` pula o item). Índice fora da lista lança RangeError. */
export function escolher(partida, indiceItem, indiceCartao) {
  const item = partida.lista.itens[indiceItem];
  if (!Number.isSafeInteger(indiceItem) || !item) throw new RangeError(`Não há item ${indiceItem} na lista.`);
  if (indiceCartao !== null && (!Number.isSafeInteger(indiceCartao) || !item.cartoes[indiceCartao])) {
    throw new RangeError(`O item "${item.nome}" não tem o cartão ${indiceCartao}.`);
  }
  const escolhas = [...partida.escolhas];
  escolhas[indiceItem] = indiceCartao;
  return Object.freeze({ ...partida, escolhas: Object.freeze(escolhas) });
}

/** Pares { item, cartao } da partida (cartao null quando pulado). */
function escolhidos(partida) {
  return partida.lista.itens.map((item, i) => ({ item, cartao: partida.escolhas[i] === null ? null : item.cartoes[partida.escolhas[i]] }));
}

function saudeDaCompra(pares) {
  const comida = pares.filter(({ item }) => item.tipo === "comida");
  if (comida.length === 0) return 0;
  const soma = comida.reduce((total, { cartao }) => total + (cartao === null ? PONTOS_ITEM_PULADO : PONTOS_DE_SAUDE[cartao.grupoNova]), 0);
  // Arredondamento simétrico: +2 e -2 na soma dão o mesmo tamanho de variação.
  // soma 0 dá 0 (Math.sign(0) é 0); fora disso, o resultado é ±1 ou mais, nunca -0.
  return Math.sign(soma) * Math.round((LIMITE_VARIACAO_SAUDE * Math.abs(soma)) / comida.length);
}

/** Estrela dos ultraprocessados: comprou comida e eles ficaram até 20% desse gasto (conta inteira). */
export function poucoUltraprocessado(gastoComidaCentavos, gastoUltraprocessadoCentavos) {
  return gastoComidaCentavos > 0 && gastoUltraprocessadoCentavos * 100 <= PORCENTO_MAXIMO_ULTRAPROCESSADOS * gastoComidaCentavos;
}

/** Avaliação da partida: gasto, estouro, saúde, estrelas e explicações, congelada. */
export function avaliarPartida(partida) {
  const pares = escolhidos(partida);
  const comprados = pares.filter(({ cartao }) => cartao !== null);
  const soma = (lista) => lista.reduce((total, { cartao }) => total + cartao.custoCentavos, 0);
  const gastoCentavos = soma(comprados);
  const comida = comprados.filter(({ item }) => item.tipo === "comida");
  const gastoComidaCentavos = soma(comida);
  const gastoUltraprocessadoCentavos = soma(comida.filter(({ cartao }) => cartao.grupoNova === "ultraprocessado"));
  const parteUltraprocessado = gastoComidaCentavos === 0 ? 0 : gastoUltraprocessadoCentavos / gastoComidaCentavos;
  const listaCompleta = comprados.length === pares.length;
  const criterios = Object.freeze({
    listaCompleta,
    // Comprar menos não é caber no orçamento: a estrela exige a lista completa.
    dentroDoOrcamento: listaCompleta && gastoCentavos <= partida.orcamentoCentavos,
    poucoUltraprocessado: poucoUltraprocessado(gastoComidaCentavos, gastoUltraprocessadoCentavos),
  });
  return Object.freeze({
    gastoCentavos,
    orcamentoCentavos: partida.orcamentoCentavos,
    estouroCentavos: Math.max(0, gastoCentavos - partida.orcamentoCentavos),
    gastoComidaCentavos,
    gastoUltraprocessadoCentavos,
    parteUltraprocessado,
    variacaoSaude: saudeDaCompra(pares),
    criterios,
    estrelas: Object.values(criterios).filter(Boolean).length,
    itensComprados: comprados.length,
    explicacoes: Object.freeze(
      pares.map(({ item, cartao }) => Object.freeze({ necessidade: item.necessidade, texto: explicarEscolha(item, cartao) })),
    ),
  });
}

/** Linhas do resultado de um cartão: o "leve 3 pague 2" vira as pagas e as de graça. */
function linhasDoCartao(cartao) {
  const pagas = { produto: cartao.nome, quantidade: cartao.quantidadePaga, precoUnitarioCentavos: cartao.precoPagoUnitarioCentavos };
  if (cartao.quantidadeLevada === cartao.quantidadePaga) return [pagas];
  const gratis = {
    produto: `${cartao.nome} (grátis no leve 3 pague 2)`,
    quantidade: cartao.quantidadeLevada - cartao.quantidadePaga,
    precoUnitarioCentavos: 0,
  };
  return [pagas, gratis];
}

function resumo(partida, avaliacao) {
  const estrelas = avaliacao.estrelas === 1 ? "1 estrela" : `${avaliacao.estrelas} estrelas`;
  const estouro = avaliacao.estouroCentavos > 0 ? ` e passou ${formatarReais(avaliacao.estouroCentavos)} do orçamento` : "";
  return (
    `Compras do mês: ${formatarReais(avaliacao.gastoCentavos)} de ${formatarReais(partida.orcamentoCentavos)}${estouro}; ` +
    `${avaliacao.itensComprados} de ${partida.lista.itens.length} itens, ${estrelas}.`
  );
}

/**
 * Cobertura da cesta: itens comprados / itens da lista, de 0 a 1. Vai no
 * resultado (campo opcional do contrato) para o núcleo medir a cesta do mês.
 */
export function coberturaDaCesta(partida) {
  const total = partida.lista.itens.length;
  return partida.escolhas.filter((escolha) => escolha !== null).length / total;
}

/** Resultado do contrato, validado e congelado. Um resultado inválido lança Error (é erro de programação). */
export function resultadoDaPartida(partida) {
  const avaliacao = avaliarPartida(partida);
  const resultado = {
    minijogo: ID_MINIJOGO,
    variacaoDinheiroCentavos: avaliacao.gastoCentavos === 0 ? 0 : -avaliacao.gastoCentavos,
    variacaoSaude: avaliacao.variacaoSaude,
    itens: escolhidos(partida).flatMap(({ cartao }) => (cartao === null ? [] : linhasDoCartao(cartao))),
    resumo: resumo(partida, avaliacao),
    coberturaDaCesta: coberturaDaCesta(partida),
  };
  const validado = validarResultado(resultado);
  if (!validado.ok) throw new Error(`Resultado inválido da compra em cartões: ${validado.erros.join(" ")}`);
  return validado.valor;
}
