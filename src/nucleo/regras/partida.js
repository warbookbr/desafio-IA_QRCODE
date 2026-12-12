// Partida (mundo 2a.1, decisão 004): a máquina de estados da semana sobre o
// mês do núcleo e o registro de ações. A partida guarda a semente, a
// dificuldade e a lista de ações aceitas; o estado é o resultado de aplicar as
// ações em ordem (refazerPartida), e por isso o save grava só o registro.
//
// Etapas: "rancho" (semana 1, antes das compras: a oferta do mês, uma
// pergunta por semana e "pagar"), "semana" (avançar, cofrinho e melhorias) e
// "balanco" (o mês fechou; "comecarMes" abre o seguinte). Na semana, a tarefa
// provisória "cortarGrama" (mundo 2a.2) gasta energia e dá bem-estar, uma vez
// por semana, até o minijogo de cortar a grama chegar. O roteiro (versão,
// pratos, ida ao Mercadão, metas, tarefas, ofertas e a tabela de melhorias,
// com o preço de cada nível por peça) entra por parâmetro: o núcleo não guarda
// preço. Dinheiro em centavos inteiros. Puro.
import {
  aplicarImprevisto,
  aplicarResultado,
  aplicarTarefa,
  bemEstarDaTarefa,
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
/** Versão das regras da partida: entra no save junto da versão do roteiro. */
export const VERSAO_DAS_REGRAS = 2;
/** Começo da descrição do lançamento de uma melhoria, para o balanço separar dos imprevistos. */
export const PREFIXO_DA_MELHORIA = "Melhoria da casa: ";
const MINIJOGO_DO_RANCHO = "rancho";

const CAMPOS = Object.freeze({
  oferta: ["levar"],
  prato: ["semana", "prato"],
  pagar: [],
  avancar: [],
  guardar: ["valorCentavos"],
  tirar: ["valorCentavos"],
  melhorar: ["objeto", "alvos", "nivel"],
  cortarGrama: [],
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

/**
 * O mês do roteiro para o mês da partida. Pendência: depois do mês 12 o roteiro
 * repete o ano 1; a decisão 004 (seção G) manda voltar ao saco sorteado no ano 2.
 */
export function mesDoRoteiro(roteiro, numero) {
  return roteiro.meses[(numero - 1) % roteiro.meses.length];
}

/**
 * Faixa de níveis de um objeto da tabela de melhorias: começa em
 * `nivelInicial` (padrão 1; 0 é o que a casa ainda não tem, como o
 * micro-ondas, mundo 2a.3) e vai até `nivelMaximo` (padrão 3).
 */
export function faixaDeNiveis(tabela) {
  return { inicial: tabela.nivelInicial ?? 1, maximo: tabela.nivelMaximo ?? NIVEL_MAXIMO };
}

function errosDoRoteiro(roteiro) {
  if (!ehObjeto(roteiro) || !Array.isArray(roteiro.meses) || roteiro.meses.length === 0) return ["roteiro: precisa ter a lista de meses."];
  if (!Array.isArray(roteiro.pratos) || roteiro.pratos.length === 0) return ["roteiro: precisa ter a lista de pratos."];
  const erros = [];
  if (typeof roteiro.versao !== "string" || roteiro.versao.length === 0) erros.push("roteiro.versao: precisa ser um texto.");
  if (!ehObjeto(roteiro.melhorias)) erros.push("roteiro.melhorias: precisa ser a tabela de melhorias por objeto.");
  for (const [id, m] of Object.entries(ehObjeto(roteiro.melhorias) ? roteiro.melhorias : {})) {
    if (typeof m?.novo !== "string" || !Array.isArray(m.alvos) || m.alvos.length === 0) erros.push(`roteiro.melhorias.${id}: precisa ter o texto "novo" e a lista de alvos.`);
    const { inicial, maximo } = faixaDeNiveis(m ?? {});
    if (![0, 1].includes(inicial) || !Number.isInteger(maximo) || maximo <= inicial || maximo > NIVEL_MAXIMO) {
      erros.push(`roteiro.melhorias.${id}: nivelInicial precisa ser 0 ou 1 e nivelMaximo, de nivelInicial + 1 a ${NIVEL_MAXIMO}.`);
      continue;
    }
    for (let n = inicial + 1; n <= maximo; n++) {
      if (!centavos(m?.precos?.[n]) || m.precos[n] < 1) erros.push(`roteiro.melhorias.${id}.precos[${n}]: precisa ser inteiro de centavos a partir de 1.`);
    }
  }
  roteiro.pratos.forEach((p, i) => {
    if (!centavos(p?.precoSemanaCentavos) || p.precoSemanaCentavos < 0) erros.push(`roteiro.pratos[${i}].precoSemanaCentavos: precisa ser inteiro de centavos.`);
  });
  const ida = roteiro.idaAoMercadao;
  if (!centavos(ida?.custoCentavos) || !Number.isInteger(ida?.energia)) erros.push("roteiro.idaAoMercadao: precisa ter custoCentavos e energia inteiros.");
  roteiro.meses.forEach((m, i) => {
    if (!centavos(m?.meta?.precoCentavos) || m.meta.precoCentavos < 1) erros.push(`roteiro.meses[${i}].meta.precoCentavos: precisa ser inteiro de centavos a partir de 1.`);
    if (m?.oferta && !centavos(m.oferta.efeitoCentavos)) erros.push(`roteiro.meses[${i}].oferta.efeitoCentavos: precisa ser inteiro de centavos.`);
  });
  const grama = roteiro.cortarGrama;
  if (grama !== undefined && (typeof grama?.nome !== "string" || !Number.isInteger(grama.energia) || grama.energia < 1 || !Number.isInteger(grama.bemEstar) || grama.bemEstar < 1)) {
    erros.push("roteiro.cortarGrama: precisa ter o nome e a energia e o bem-estar inteiros a partir de 1.");
  }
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
    gramaCortadaNaSemana: null,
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

/**
 * O total do rancho até aqui: os pratos já escolhidos, a ida ao Mercadão e o
 * efeito da oferta levada. `cabe` diz se o dinheiro do mês cobre.
 */
export function totalDoRancho(partida) {
  const { roteiro, roteiroDoMes, rancho, mes } = partida;
  const porId = new Map(roteiro.pratos.map((p) => [p.id, p]));
  const pratos = rancho.pratos.reduce((s, id) => s + porId.get(id).precoSemanaCentavos, 0);
  const efeito = rancho.oferta === "levar" ? roteiroDoMes.oferta.efeitoCentavos : 0;
  const totalCentavos = pratos + roteiro.idaAoMercadao.custoCentavos + efeito;
  return { totalCentavos, cabe: totalCentavos <= mes.saldoCentavos };
}

/** Aplica o rancho no mês do núcleo: os quatro pratos, a ida e o efeito da oferta levada. */
function fecharRancho(estado) {
  const { roteiro, roteiroDoMes, mes } = estado;
  const { pratos } = estado.rancho;
  const porId = new Map(roteiro.pratos.map((p) => [p.id, p]));
  const ida = roteiro.idaAoMercadao;
  const levou = estado.rancho.oferta === "levar";
  const itens = pratos.map((id, i) => ({ produto: `${porId.get(id).nome} (semana ${i + 1})`, quantidade: 1, precoUnitarioCentavos: porId.get(id).precoSemanaCentavos }));
  itens.push({ produto: ida.nome, quantidade: 1, precoUnitarioCentavos: ida.custoCentavos });
  const { totalCentavos: total } = totalDoRancho(estado);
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
  return { estado: { ...estado, mes: r.mes, etapa: "semana", daSemana } };
}

function pagar(estado) {
  if (estado.etapa !== "rancho") return recusar("O rancho do mês já foi feito.");
  if (estado.rancho.pratos.length < SEMANAS_DO_RANCHO) return recusar(`Responda as ${SEMANAS_DO_RANCHO} semanas antes de pagar o rancho.`);
  return fecharRancho(estado);
}

function prato(estado, { semana, prato: id }) {
  if (estado.etapa !== "rancho") return recusar("O rancho do mês já foi feito.");
  if (estado.roteiroDoMes.oferta && estado.rancho.oferta === null) return recusar("Responda a oferta do mês antes das perguntas.");
  if (!estado.roteiro.pratos.some((p) => p.id === id)) return recusar(`acao.prato: desconhecido (${JSON.stringify(id)}).`);
  const respondidas = estado.rancho.pratos.length;
  const ultima = Math.min(respondidas + 1, SEMANAS_DO_RANCHO);
  if (!Number.isInteger(semana) || semana < 1 || semana > ultima) {
    return recusar(`acao.semana: dá para responder da semana 1 à ${ultima}; recebi ${JSON.stringify(semana)}.`);
  }
  const pratos = [...estado.rancho.pratos];
  pratos[semana - 1] = id;
  return { estado: { ...estado, rancho: { ...estado.rancho, pratos } } };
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
    // A semana 4 também tem resumo (o que mudou nela), antes do balanço; sem nada, não há resumo.
    const linhas = linhasDoResumo(estado.daSemana);
    const balanco = fecharMes(mes);
    return { estado: { ...estado, etapa: "balanco", balanco, resumo: linhas.length > 0 ? { semana: mes.semana, linhas } : null, daSemana: [] } };
  }
  const r = doNucleo(avancarSemana(mes));
  if (r.erros) return { erros: r.erros };
  const entrou = { indicador: "energia", causa: "Descanso do fim de semana", variacao: r.mes.energia - mes.energia };
  const resumo = { semana: mes.semana, linhas: linhasDoResumo([...estado.daSemana, entrou]) };
  return { estado: { ...estado, mes: r.mes, resumo, daSemana: [], gramaCortadaNaSemana: null } };
}

/** Cofrinho e melhoria só valem na etapa da semana: depois do rancho e antes do balanço. */
function naSemana(estado) {
  if (estado.etapa === "rancho") return ["Faça o rancho do mês antes."];
  return estado.etapa === "balanco" ? ["O mês já fechou: comece o mês seguinte."] : [];
}

function cofrinho(estado, { valorCentavos }, guardar) {
  const erros = naSemana(estado);
  if (erros.length > 0) return { erros };
  const r = doNucleo(guardar ? guardarNaReserva(estado.mes, valorCentavos) : retirarDaReserva(estado.mes, valorCentavos));
  if (r.erros) return r;
  const causa = guardar ? "Guardado no cofrinho" : "Tirado do cofrinho";
  const sinal = guardar ? 1 : -1;
  const linhas = [
    { indicador: "dinheiro", causa, variacao: -sinal * valorCentavos },
    { indicador: "cofrinho", causa, variacao: sinal * valorCentavos },
  ];
  return { estado: { ...estado, mes: r.mes, daSemana: [...estado.daSemana, ...linhas] } };
}

/**
 * Melhoria da casa: `{ objeto, alvos, nivel }`. O objeto e os alvos vêm da
 * tabela de melhorias do roteiro; cada alvo sobe um nível só (do atual para o
 * seguinte), e num objeto "só conjunto" vão todas as peças no menor nível.
 * A faixa de níveis vem da tabela (faixaDeNiveis: o micro-ondas vai do 0 ao 1). O
 * preço é o da tabela, por peça. Paga com o dinheiro e, se faltar, com o cofrinho.
 */
function melhorar(estado, { objeto, alvos, nivel }) {
  const erros = naSemana(estado);
  if (erros.length > 0) return { erros };
  const tabela = Object.hasOwn(estado.roteiro.melhorias, objeto) ? estado.roteiro.melhorias[objeto] : null;
  if (!tabela) return recusar(`acao.objeto: desconhecido (${JSON.stringify(objeto)}).`);
  if (!Array.isArray(alvos) || alvos.length === 0 || new Set(alvos).size !== alvos.length) return recusar("acao.alvos: precisa ser uma lista de alvos sem repetição.");
  const estranhos = alvos.filter((a) => !tabela.alvos.includes(a));
  if (estranhos.length > 0) return recusar(`acao.alvos: ${estranhos.join(", ")} não é peça de ${objeto}.`);
  const { inicial, maximo } = faixaDeNiveis(tabela);
  if (!Number.isInteger(nivel) || nivel < inicial + 1 || nivel > maximo) return recusar(`acao.nivel: precisa ser de ${inicial + 1} a ${maximo}.`);
  const nivelDe = (a) => estado.casa[a] ?? inicial;
  const fora = alvos.filter((a) => nivelDe(a) !== nivel - 1);
  if (fora.length > 0) return recusar(`${tabela.novo}: ${fora.join(", ")} não está no nível ${nivel - 1}; cada peça sobe um nível por vez.`);
  if (tabela.soConjunto) {
    const menor = Math.min(...tabela.alvos.map(nivelDe));
    const doConjunto = tabela.alvos.filter((a) => nivelDe(a) === menor);
    if (menor !== nivel - 1 || doConjunto.length !== alvos.length) return recusar(`${tabela.novo}: aqui só dá para melhorar o conjunto.`);
  }
  const precoCentavos = alvos.length * tabela.precos[nivel];
  const { mes } = estado;
  const doSaldo = Math.max(0, mes.saldoCentavos);
  if (precoCentavos > doSaldo + mes.reservaCentavos) return recusar(`${tabela.novo}: o preço passa do dinheiro mais o cofrinho.`);
  let atual = mes;
  const doCofrinho = Math.max(0, precoCentavos - doSaldo);
  if (doCofrinho > 0) {
    const tirado = doNucleo(retirarDaReserva(atual, doCofrinho));
    if (tirado.erros) return tirado;
    atual = tirado.mes;
  }
  const pago = doNucleo(aplicarImprevisto(atual, { descricao: `${PREFIXO_DA_MELHORIA}${tabela.novo} (nível ${nivel})`, valorCentavos: precoCentavos }));
  if (pago.erros) return pago;
  const casa = { ...estado.casa, ...Object.fromEntries(alvos.map((a) => [a, nivel])) };
  // Cada real sai de um lugar só: a parte do dinheiro numa linha, a do cofrinho em outra.
  const linhas = [
    { indicador: "dinheiro", causa: tabela.novo, variacao: -(precoCentavos - doCofrinho) },
    { indicador: "cofrinho", causa: tabela.novo, variacao: -doCofrinho },
  ];
  return { estado: { ...estado, mes: pago.mes, casa, daSemana: [...estado.daSemana, ...linhas] } };
}

/** Recusa da grama quando o bem-estar do mês já chegou ao teto (revisão do PR #43, achado 5). */
export const GRAMA_EM_DIA = "A grama já está em dia: o bem-estar deste mês chegou ao máximo.";

/**
 * Tarefa provisória "Cortar a grama" (mundo 2a.2): gasta a energia do roteiro
 * e dá o bem-estar dele, até o teto do mês, uma vez por semana. Entra no mês
 * como tarefa da casa (`aplicarTarefa`), não como partida de minijogo: sem
 * lançamento de dinheiro. Com o bem-estar do mês no teto, é recusada sem
 * gastar energia. O minijogo de verdade fica para a frente dele.
 */
function cortarGrama(estado) {
  const erros = naSemana(estado);
  if (erros.length > 0) return { erros };
  const tarefa = estado.roteiro.cortarGrama;
  if (!tarefa) return recusar("Este roteiro não tem a tarefa de cortar a grama.");
  if (estado.gramaCortadaNaSemana === estado.mes.semana) return recusar("A grama já foi cortada nesta semana.");
  const { mes } = estado;
  if (bemEstarDaTarefa(mes, tarefa.bemEstar) <= 0) return recusar(GRAMA_EM_DIA);
  const r = doNucleo(aplicarTarefa(mes, tarefa));
  if (r.erros) return r;
  const linhas = [
    { indicador: "energia", causa: tarefa.nome, variacao: r.mes.energia - mes.energia },
    { indicador: "bemEstar", causa: tarefa.nome, variacao: r.mes.bemEstar - mes.bemEstar },
  ];
  return { estado: { ...estado, mes: r.mes, gramaCortadaNaSemana: mes.semana, daSemana: [...estado.daSemana, ...linhas] } };
}

function comecarMes(estado) {
  if (estado.etapa !== "balanco") return recusar("O mês ainda não fechou.");
  return { estado: novoMes(estado, iniciarMes(inicioDoProximoMes(estado.balanco))) };
}

const ACOES = {
  oferta,
  prato,
  pagar,
  avancar,
  guardar: (e, a) => cofrinho(e, a, true),
  tirar: (e, a) => cofrinho(e, a, false),
  melhorar,
  cortarGrama,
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
