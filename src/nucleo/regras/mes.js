// O mês em regras puras: entra a renda, vencem as contas fixas, os resultados
// dos minijogos mexem no saldo e na saúde e o fim do mês vira o balanço, que
// abre o mês seguinte. Tudo devolvido congelado; nada do que entra é alterado.
// Valores e regras no plano da etapa 2 do núcleo.
import { ESCALA, LIMITE_VARIACAO_SAUDE_MES, VERSAO_CONTRATO, validarEstadoDoMes, validarResultado } from "../contrato/index.js";
import { centavos, criarValidacao, inteiro, lista, objeto, texto } from "../contrato/validacao.js";
import { montarBalanco } from "./balanco.js";
import { somarSaude } from "./saude.js";
import { ENERGIA_INICIAL, SAUDE_INICIAL, VALORES_DO_MES } from "./valores_do_mes.js";

const validarInicio = criarValidacao(
  "inicioDoMes",
  objeto({
    mes: inteiro({ minimo: 1 }),
    semente: inteiro(),
    saldoCentavos: centavos(),
    saude: inteiro(ESCALA),
    energia: inteiro(ESCALA),
  }),
);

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

const MES_DESCONHECIDO = "Mês desconhecido: use o mês devolvido por iniciarMes ou pela última aplicação de resultado.";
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

/** Começo da partida: mês 1, sem saldo, com a saúde e a energia iniciais. */
export function iniciarPartida({ semente }) {
  return congelar({ mes: 1, semente, saldoCentavos: 0, saude: SAUDE_INICIAL, energia: ENERGIA_INICIAL });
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
 * Começa o mês: o saldo anterior recebe a renda e paga as contas fixas.
 * Lança RangeError, com mensagem em português, se o início ou os valores
 * (renda e contas em centavos inteiros) forem inválidos.
 */
export function iniciarMes(inicio, valoresDoMes = VALORES_DO_MES) {
  const validado = validarInicio(inicio);
  if (!validado.ok) throw new RangeError(`Início do mês inválido:\n${validado.erros.join("\n")}`);
  const { mes, semente, saldoCentavos, saude, energia } = validado.valor;
  const valoresValidados = validarValores(valoresDoMes);
  if (!valoresValidados.ok) throw new RangeError(`Valores do mês inválidos:\n${valoresValidados.erros.join("\n")}`);
  const valores = valoresValidados.valor;
  const lancamentos = [
    { tipo: "renda", descricao: valores.renda.nome, valorCentavos: valores.renda.valorCentavos },
    ...valores.contas.map((conta) => ({ tipo: "conta", descricao: conta.nome, valorCentavos: -conta.valorCentavos })),
  ];
  const saldoDepois = lancamentos.reduce((saldo, l) => saldo + l.valorCentavos, saldoCentavos);
  if (!Number.isSafeInteger(saldoDepois)) {
    throw new RangeError(`Início do mês inválido: o saldo ficaria grande demais para ser exato em centavos (${saldoDepois}).`);
  }
  return registrar(congelar({
    mes,
    semente,
    saldoInicialCentavos: saldoCentavos,
    saldoCentavos: saldoDepois,
    saudeInicial: saude,
    saude,
    energia,
    renda: { nome: valores.renda.nome, valorCentavos: valores.renda.valorCentavos },
    contas: valores.contas.map(({ nome, valorCentavos }) => ({ nome, valorCentavos })),
    lancamentos,
    resultados: [],
    variacaoSaudeDoMes: 0,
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
  });
  if (!validado.ok) throw new RangeError(`Estado do mês inválido:\n${validado.erros.join("\n")}`);
  return validado.valor;
}

/**
 * Aplica o resultado de um minijogo ao mês. Devolve `{ ok: true, mes }` com o
 * mês novo ou `{ ok: false, erros }`; com `ok: false` o mês não muda.
 */
export function aplicarResultado(mes, resultado) {
  const controle = controleDe(mes);
  if (!controle) return { ok: false, erros: [MES_DESCONHECIDO] };
  if (controle.cadeia.fechado) {
    return { ok: false, erros: [`O mês ${mes.mes} já foi fechado: o resultado precisa ir para o mês seguinte.`] };
  }
  if (controle.usado) return { ok: false, erros: [SO_O_MAIS_RECENTE] };
  const ehObjeto = resultado !== null && typeof resultado === "object";
  if (ehObjeto && controle.cadeia.aplicados.has(resultado)) {
    return { ok: false, erros: [`Este resultado já foi aplicado no mês ${mes.mes}; cada partida conta uma vez só.`] };
  }
  const validado = validarResultado(resultado);
  if (!validado.ok) return { ok: false, erros: validado.erros };
  const { minijogo, variacaoDinheiroCentavos, variacaoSaude, resumo } = validado.valor;
  const saldoCentavos = mes.saldoCentavos + variacaoDinheiroCentavos;
  if (!Number.isSafeInteger(saldoCentavos)) {
    return { ok: false, erros: [`O saldo ficaria grande demais para ser exato em centavos (${saldoCentavos}).`] };
  }
  // Teto do mês: a soma das variações aplicadas fica em ±LIMITE_VARIACAO_SAUDE_MES,
  // na ordem em que os resultados chegam; o que passa é cortado.
  const variacaoSaudeDoMes = Math.min(LIMITE_VARIACAO_SAUDE_MES, Math.max(-LIMITE_VARIACAO_SAUDE_MES, mes.variacaoSaudeDoMes + variacaoSaude));
  const variacaoSaudeAplicada = variacaoSaudeDoMes - mes.variacaoSaudeDoMes;
  controle.usado = true;
  if (ehObjeto) controle.cadeia.aplicados.add(resultado);
  return {
    ok: true,
    mes: registrar(congelar({
      ...mes,
      saldoCentavos,
      saude: somarSaude(mes.saude, variacaoSaudeAplicada),
      variacaoSaudeDoMes,
      lancamentos: [...mes.lancamentos, { tipo: "minijogo", descricao: resumo, valorCentavos: variacaoDinheiroCentavos }],
      resultados: [...mes.resultados, { minijogo, variacaoDinheiroCentavos, variacaoSaude, variacaoSaudeAplicada, resumo }],
    }), controle.cadeia),
  };
}

/**
 * Fecha o mês e devolve o balanço (formato em balanco.js). Depois disso, o mês
 * (todas as versões dele) recusa resultados. Fechar de novo devolve o mesmo balanço.
 * Lança erro para um mês desconhecido ou que não é o mais recente.
 */
export function fecharMes(mes) {
  const controle = controleDe(mes);
  if (!controle) throw new Error(MES_DESCONHECIDO);
  if (controle.usado) throw new Error(SO_O_MAIS_RECENTE);
  controle.cadeia.fechado = true;
  return congelar(montarBalanco(mes));
}

/** Início do mês seguinte a partir do balanço: herda saldo, saúde e energia. */
export function inicioDoProximoMes(balanco) {
  return congelar({
    mes: balanco.mes + 1,
    semente: balanco.semente,
    saldoCentavos: balanco.saldoFinalCentavos,
    saude: balanco.saudeFinal,
    energia: balanco.energia,
  });
}
