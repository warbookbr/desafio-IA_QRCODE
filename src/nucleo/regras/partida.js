// Partida (mundo 2a.1, decisão 004): a máquina de estados da semana sobre o
// mês do núcleo e o registro de ações. A partida guarda a semente, a
// dificuldade e a lista de ações aceitas; o estado é o resultado de aplicar as
// ações em ordem (refazerPartida), e por isso o save grava só o registro.
//
// Etapas: "rancho" (semana 1, antes das compras: a oferta do mês e uma
// pergunta por semana), "semana" (avançar, cofrinho e melhorias) e "balanco"
// (o mês fechou; "comecarMes" abre o seguinte). O roteiro (pratos, ida ao
// Mercadão, metas, tarefas e ofertas) entra por parâmetro: o núcleo não guarda
// preço. Dinheiro em centavos inteiros. Puro.
import {
  aplicarImprevisto,
  aplicarResultado,
  avancarSemana,
  fecharMes,
  guardarNaReserva,
  iniciarMes,
  iniciarPartida,
  inicioDoProximoMes,
  retirarDaReserva,
} from "./mes.js";

/** Por enquanto só a normal é jogável (decisão 004, seção F). */
export const DIFICULDADES_JOGAVEIS = Object.freeze(["normal"]);
export const DIFICULDADES_EM_DESENVOLVIMENTO = Object.freeze(["tranquila", "apertada"]);
export const SEMANAS_DO_RANCHO = 4;
const NIVEL_MAXIMO = 3;
const MINIJOGO_DO_RANCHO = "rancho";

const CAMPOS = Object.freeze({
  oferta: ["levar"],
  prato: ["semana", "prato"],
  avancar: [],
  guardar: ["valorCentavos"],
  tirar: ["valorCentavos"],
  melhorar: ["nome", "alvos", "nivel", "precoCentavos"],
  comecarMes: [],
});

function congelar(valor) {
  if (valor !== null && typeof valor === "object" && !Object.isFrozen(valor)) {
    for (const filho of Object.values(valor)) congelar(filho);
    Object.freeze(valor);
  }
  return valor;
}

const ehObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const centavos = (v) => Number.isSafeInteger(v);

/** O mês do roteiro para o mês da partida (depois do último, o roteiro repete o último ano). */
export function mesDoRoteiro(roteiro, numero) {
  return roteiro.meses[(numero - 1) % roteiro.meses.length];
}

function errosDoRoteiro(roteiro) {
  if (!ehObjeto(roteiro) || !Array.isArray(roteiro.meses) || roteiro.meses.length === 0) return ["roteiro: precisa ter a lista de meses."];
  if (!Array.isArray(roteiro.pratos) || roteiro.pratos.length === 0) return ["roteiro: precisa ter a lista de pratos."];
  const erros = [];
  roteiro.pratos.forEach((p, i) => {
    if (!centavos(p?.precoSemanaCentavos) || p.precoSemanaCentavos < 0) erros.push(`roteiro.pratos[${i}].precoSemanaCentavos: precisa ser inteiro de centavos.`);
  });
  const ida = roteiro.idaAoMercadao;
  if (!centavos(ida?.custoCentavos) || !Number.isInteger(ida?.energia)) erros.push("roteiro.idaAoMercadao: precisa ter custoCentavos e energia inteiros.");
  roteiro.meses.forEach((m, i) => {
    if (!centavos(m?.meta?.precoCentavos)) erros.push(`roteiro.meses[${i}].meta.precoCentavos: precisa ser inteiro de centavos.`);
    if (m?.oferta && !centavos(m.oferta.efeitoCentavos)) erros.push(`roteiro.meses[${i}].oferta.efeitoCentavos: precisa ser inteiro de centavos.`);
  });
  return erros;
}

function novoMes(estado, mes) {
  return {
    ...estado,
    mes,
    etapa: "rancho",
    balanco: null,
    resumo: null,
    rancho: { oferta: null, pratos: [] },
    roteiroDoMes: mesDoRoteiro(estado.roteiro, mes.mes),
    daSemana: [],
  };
}

/**
 * Cria a partida: `{ semente, dificuldade }` (padrão "normal") e o roteiro.
 * Devolve `{ ok: true, partida }` ou `{ ok: false, erros }`.
 */
export function criarPartida({ semente, dificuldade = "normal" } = {}, roteiro) {
  if (!Number.isSafeInteger(semente)) return { ok: false, erros: [`semente: precisa ser um inteiro; recebi ${JSON.stringify(semente)}.`] };
  if (DIFICULDADES_EM_DESENVOLVIMENTO.includes(dificuldade)) {
    return { ok: false, erros: [`dificuldade: a ${dificuldade} está em desenvolvimento; por enquanto só a normal é jogável.`] };
  }
  if (!DIFICULDADES_JOGAVEIS.includes(dificuldade)) return { ok: false, erros: [`dificuldade: desconhecida (${JSON.stringify(dificuldade)}).`] };
  const erros = errosDoRoteiro(roteiro);
  if (erros.length > 0) return { ok: false, erros };
  const mes = iniciarMes(iniciarPartida({ semente, dificuldade }));
  const base = { semente, dificuldade, roteiro, acoes: [], casa: {} };
  return { ok: true, partida: congelar(novoMes(base, mes)) };
}

function errosDaAcao(acao) {
  if (!ehObjeto(acao) || !Object.hasOwn(CAMPOS, acao.tipo)) return [`acao.tipo: desconhecido (${JSON.stringify(acao?.tipo)}).`];
  const esperados = ["tipo", ...CAMPOS[acao.tipo]].sort().join(",");
  const recebidos = Object.keys(acao).sort().join(",");
  if (esperados !== recebidos) return [`acao: a ação "${acao.tipo}" leva os campos ${esperados}; recebi ${recebidos}.`];
  return [];
}

const recusar = (...erros) => ({ ok: false, erros });
const doNucleo = (r) => (r.ok ? { mes: r.mes } : { erros: r.erros });

function oferta(estado, { levar }) {
  if (estado.etapa !== "rancho") return recusar("O rancho do mês já foi feito.");
  if (!estado.roteiroDoMes.oferta) return recusar("Este mês não tem oferta.");
  if (estado.rancho.oferta !== null) return recusar("A oferta do mês já foi respondida.");
  if (typeof levar !== "boolean") return recusar("acao.levar: precisa ser true ou false.");
  return { estado: { ...estado, rancho: { ...estado.rancho, oferta: levar ? "levar" : "deixar" } } };
}

/** Aplica o rancho no mês do núcleo: os quatro pratos, a ida e o efeito da oferta levada. */
function fecharRancho(estado, pratos) {
  const { roteiro, roteiroDoMes, mes } = estado;
  const porId = new Map(roteiro.pratos.map((p) => [p.id, p]));
  const ida = roteiro.idaAoMercadao;
  const levou = estado.rancho.oferta === "levar";
  const efeito = levou ? roteiroDoMes.oferta.efeitoCentavos : 0;
  const itens = pratos.map((id, i) => ({ produto: `${porId.get(id).nome} (semana ${i + 1})`, quantidade: 1, precoUnitarioCentavos: porId.get(id).precoSemanaCentavos }));
  itens.push({ produto: ida.nome, quantidade: 1, precoUnitarioCentavos: ida.custoCentavos });
  const total = itens.reduce((s, item) => s + item.precoUnitarioCentavos, 0) + efeito;
  const resultado = {
    minijogo: MINIJOGO_DO_RANCHO,
    variacaoDinheiroCentavos: -total,
    variacaoSaude: 0,
    coberturaDaCesta: 1,
    itens,
    resumo: levou ? `Rancho no Mercadão, com ${roteiroDoMes.oferta.produto.toLowerCase()} da oferta` : "Rancho no Mercadão",
  };
  const r = aplicarResultado(mes, resultado, { custoEnergia: Math.min(mes.energia, ida.energia), tipo: "compras" });
  if (!r.ok) return { erros: r.erros };
  const daSemana = [...estado.daSemana, { indicador: "dinheiro", causa: "Rancho no Mercadão", variacao: -total }, { indicador: "energia", causa: ida.nome, variacao: -(mes.energia - r.mes.energia) }];
  return { estado: { ...estado, mes: r.mes, etapa: "semana", rancho: { ...estado.rancho, pratos }, daSemana } };
}

function prato(estado, { semana, prato: id }) {
  if (estado.etapa !== "rancho") return recusar("O rancho do mês já foi feito.");
  if (estado.roteiroDoMes.oferta && estado.rancho.oferta === null) return recusar("Responda a oferta do mês antes das perguntas.");
  if (!estado.roteiro.pratos.some((p) => p.id === id)) return recusar(`acao.prato: desconhecido (${JSON.stringify(id)}).`);
  const respondidas = estado.rancho.pratos.length;
  if (!Number.isInteger(semana) || semana < 1 || semana > respondidas + 1) {
    return recusar(`acao.semana: a próxima pergunta é a da semana ${respondidas + 1}; recebi ${JSON.stringify(semana)}.`);
  }
  const pratos = [...estado.rancho.pratos];
  pratos[semana - 1] = id;
  if (pratos.length < SEMANAS_DO_RANCHO) return { estado: { ...estado, rancho: { ...estado.rancho, pratos } } };
  return fecharRancho(estado, pratos);
}

/** As linhas do resumo da semana: as do mesmo indicador e causa somadas, sem as de valor zero. */
function linhasDoResumo(linhas) {
  const somadas = [];
  for (const linha of linhas) {
    const igual = somadas.find((l) => l.indicador === linha.indicador && l.causa === linha.causa);
    if (igual) igual.variacao += linha.variacao;
    else somadas.push({ ...linha });
  }
  return somadas.filter((l) => l.variacao !== 0);
}

function avancar(estado) {
  if (estado.etapa === "rancho") return recusar("Faça o rancho do mês antes de avançar a semana.");
  if (estado.etapa === "balanco") return recusar("O mês já fechou: comece o mês seguinte.");
  const { mes } = estado;
  if (mes.semana >= SEMANAS_DO_RANCHO) {
    const balanco = fecharMes(mes);
    return { estado: { ...estado, etapa: "balanco", balanco, resumo: null, daSemana: [] } };
  }
  const r = doNucleo(avancarSemana(mes));
  if (r.erros) return { erros: r.erros };
  const entrou = { indicador: "energia", causa: `Energia da semana ${mes.semana + 1}`, variacao: r.mes.energia - mes.energia };
  const resumo = { semana: mes.semana, linhas: linhasDoResumo([...estado.daSemana, entrou]) };
  return { estado: { ...estado, mes: r.mes, resumo, daSemana: [] } };
}

function naSemana(estado) {
  return estado.etapa === "balanco" ? ["O mês já fechou: comece o mês seguinte."] : [];
}

function cofrinho(estado, { valorCentavos }, guardar) {
  const erros = naSemana(estado);
  if (erros.length > 0) return { erros };
  const r = doNucleo(guardar ? guardarNaReserva(estado.mes, valorCentavos) : retirarDaReserva(estado.mes, valorCentavos));
  if (r.erros) return r;
  const linha = { indicador: "cofrinho", causa: "Guardado no cofrinho", variacao: guardar ? valorCentavos : -valorCentavos };
  return { estado: { ...estado, mes: r.mes, daSemana: [...estado.daSemana, linha] } };
}

function melhorar(estado, { nome, alvos, nivel, precoCentavos }) {
  const erros = naSemana(estado);
  if (erros.length > 0) return { erros };
  if (typeof nome !== "string" || nome.length === 0) return recusar("acao.nome: precisa ser um texto.");
  if (!Array.isArray(alvos) || alvos.length === 0 || !alvos.every((a) => typeof a === "string")) return recusar("acao.alvos: precisa ser uma lista de textos.");
  if (!Number.isInteger(nivel) || nivel < 2 || nivel > NIVEL_MAXIMO) return recusar(`acao.nivel: precisa ser de 2 a ${NIVEL_MAXIMO}.`);
  if (!centavos(precoCentavos) || precoCentavos < 1) return recusar("acao.precoCentavos: precisa ser inteiro de centavos a partir de 1.");
  const atrasado = alvos.filter((a) => (estado.casa[a] ?? 1) >= nivel);
  if (atrasado.length > 0) return recusar(`${nome}: ${atrasado.join(", ")} já está no nível ${nivel} ou acima.`);
  const { mes } = estado;
  const doSaldo = Math.max(0, mes.saldoCentavos);
  if (precoCentavos > doSaldo + mes.reservaCentavos) return recusar(`${nome}: o preço passa do dinheiro mais o cofrinho.`);
  let atual = mes;
  const doCofrinho = Math.max(0, precoCentavos - doSaldo);
  if (doCofrinho > 0) {
    const tirado = doNucleo(retirarDaReserva(atual, doCofrinho));
    if (tirado.erros) return tirado;
    atual = tirado.mes;
  }
  const pago = doNucleo(aplicarImprevisto(atual, { descricao: `Melhoria da casa: ${nome} (nível ${nivel})`, valorCentavos: precoCentavos }));
  if (pago.erros) return pago;
  const casa = { ...estado.casa, ...Object.fromEntries(alvos.map((a) => [a, nivel])) };
  const linhas = [{ indicador: "dinheiro", causa: `${nome} nova`, variacao: -precoCentavos }];
  if (doCofrinho > 0) linhas.push({ indicador: "cofrinho", causa: `${nome}: pago com o cofrinho`, variacao: -doCofrinho });
  return { estado: { ...estado, mes: pago.mes, casa, daSemana: [...estado.daSemana, ...linhas] } };
}

function comecarMes(estado) {
  if (estado.etapa !== "balanco") return recusar("O mês ainda não fechou.");
  return { estado: novoMes(estado, iniciarMes(inicioDoProximoMes(estado.balanco))) };
}

const ACOES = {
  oferta,
  prato,
  avancar,
  guardar: (e, a) => cofrinho(e, a, true),
  tirar: (e, a) => cofrinho(e, a, false),
  melhorar,
  comecarMes,
};

/**
 * Joga uma ação na partida. Devolve `{ ok: true, partida }`, com a ação no
 * registro, ou `{ ok: false, erros }`, sem mudar nada.
 */
export function jogar(partida, acao) {
  const errosForma = errosDaAcao(acao);
  if (errosForma.length > 0) return { ok: false, erros: errosForma };
  const r = ACOES[acao.tipo](partida, acao);
  if (r.erros) return { ok: false, erros: r.erros };
  const copia = JSON.parse(JSON.stringify(acao));
  return { ok: true, partida: congelar({ ...r.estado, acoes: [...partida.acoes, copia] }) };
}

/**
 * Refaz a partida a partir do registro `{ semente, dificuldade, acoes }`.
 * Devolve `{ ok: true, partida }` ou `{ ok: false, erros }`, dizendo qual ação não vale.
 */
export function refazerPartida({ semente, dificuldade, acoes }, roteiro) {
  const criada = criarPartida({ semente, dificuldade }, roteiro);
  if (!criada.ok) return criada;
  if (!Array.isArray(acoes)) return { ok: false, erros: ["acoes: precisa ser uma lista."] };
  let partida = criada.partida;
  for (const [i, acao] of acoes.entries()) {
    const r = jogar(partida, acao);
    if (!r.ok) return { ok: false, erros: r.erros.map((e) => `acoes[${i}]: ${e}`) };
    partida = r.partida;
  }
  return { ok: true, partida };
}
