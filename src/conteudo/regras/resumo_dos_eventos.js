// Resumo de uma opção de evento em 6 meses e a dominância entre opções
// (conteúdo, etapa 4). O custo cobrado de cada parcela (hoje, cada vez do que
// se repete, cada semana de uma solução, o risco) sai de uma conta só, a mesma
// que o robô dos eventos cobra e que o núcleo vai cobrar: o imprevisto com a
// intensidade da dificuldade e depois a piora da espera, se houver; o preço de
// tabela igual em toda dificuldade; o dia de trabalho perdido e a hora extra
// pela renda da dificuldade. A conta é inteira, numa unidade só (o centavo), e
// arredonda uma vez, no fim, com o meio centavo para longe do zero (o mesmo
// para ganho e custo). O risco entra no total pela chance, com o mesmo
// arredondamento. A energia que o evento pede custa bem-estar (-1 a cada 10
// ou fração, o cansaço), pela mesma função no resumo e no robô. O que se repete começa no
// período seguinte ao evento: o custo da semana do evento é o preço cheio. O
// leve ignorado é uma opção implícita: piora a cada período e depois vira
// urgente (com o custo da piora), fica quebrado ou passa. Plano da etapa 4.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { DIFICULDADES } from "../../nucleo/regras/valores_da_dificuldade.js";
import { VALORES_DO_BEM_ESTAR } from "../../nucleo/regras/valores_do_bem_estar.js";
import { ATE_RESOLVER, COMO_FICA, DIFICULDADES_IDS, HORIZONTE_MESES, HORIZONTE_SEMANAS, ID_DE_IGNORAR, SEMANAS_DO_PERIODO } from "./eventos.js";

const PONTOS_BASE = 10000;

/** Dias do mês na folha (o desconto da falta é 1/30 do salário). */
export const DIAS_DA_FOLHA = 30;
/** A falta sem justificativa tira o dia e o descanso semanal remunerado: 2 dias de salário. */
export const DIAS_DESCONTADOS_POR_FALTA = 2;
/** Horas de trabalho do mês na folha (a hora é a renda dividida por 220). */
export const HORAS_DA_FOLHA = 220;
/** A hora extra paga 50% a mais que a hora normal (CLT, art. 59). */
export const ADICIONAL_DA_HORA_EXTRA_PONTOS_BASE = 5000;

/**
 * Limite de energia de uma semana para os eventos: a energia da semana na
 * faixa regular de saúde (80 por mês, 20 por semana; núcleo, etapa 5). O
 * evento não tira mais que isso da energia da semana.
 *
 * O custo da energia (o cansaço): cada 10 de energia, ou fração, que o evento
 * pede numa semana tira 1 de bem-estar, dentro ou acima do limite. É a tarefa
 * da semana que a família deixa de fazer (arrumar a casa, cozinhar com calma:
 * de 5 a 10 de energia cada, docs/JOGO.md), e o que passa do limite não sai da
 * energia, só do bem-estar. A mesma função no resumo e no robô.
 */
export const LIMITE_DE_ENERGIA_DA_SEMANA = 20;
export const ENERGIA_POR_PONTO_DE_BEM_ESTAR = 10;

const dificuldade = (id) => {
  if (!DIFICULDADES_IDS.includes(id)) throw new RangeError(`A dificuldade ${JSON.stringify(id)} não existe; use ${DIFICULDADES_IDS.join(", ")}.`);
  return DIFICULDADES[id];
};

function inteiroAPartirDeZero(nome, valor) {
  if (!Number.isSafeInteger(valor) || valor < 0) throw new RangeError(`${nome} precisa ser um inteiro a partir de 0; recebi ${String(valor)}.`);
}

/**
 * Divide dois inteiros (BigInt) e arredonda ao inteiro mais próximo, com o meio
 * para longe do zero: 2,5 vira 3 e -2,5 vira -3 (o mesmo para ganho e custo).
 */
export function dividirArredondando(numerador, denominador) {
  const negativo = numerador < 0n !== denominador < 0n;
  const n = numerador < 0n ? -numerador : numerador;
  const d = denominador < 0n ? -denominador : denominador;
  const modulo = (2n * n + d) / (2n * d);
  return negativo ? -modulo : modulo;
}

const arredondar = (numerador, denominador) => Number(dividirArredondando(BigInt(numerador), BigInt(denominador)));

/** Custo com a intensidade da dificuldade (pontos-base: 12500 é 125%), arredondado ao centavo. Ganho e zero não mudam. */
export function custoComIntensidade(custoCentavos, intensidadePontosBase) {
  if (custoCentavos <= 0) return custoCentavos;
  return arredondar(BigInt(custoCentavos) * BigInt(intensidadePontosBase), PONTOS_BASE);
}

/** O que a família perde por dias de falta sem justificativa: cada dia tira 1/30 do salário e o descanso semanal remunerado (2/30). */
export function custoDaFalta(rendaCentavos, dias = 1) {
  inteiroAPartirDeZero("A renda", rendaCentavos);
  inteiroAPartirDeZero("Os dias", dias);
  return arredondar(BigInt(rendaCentavos) * BigInt(DIAS_DESCONTADOS_POR_FALTA * dias), DIAS_DA_FOLHA);
}

/** O que a família ganha com horas extras: a renda por 220 horas, com 50% a mais, por hora. */
export function ganhoDaHoraExtra(rendaCentavos, horas) {
  inteiroAPartirDeZero("A renda", rendaCentavos);
  inteiroAPartirDeZero("As horas", horas);
  return arredondar(BigInt(rendaCentavos) * BigInt(horas) * BigInt(PONTOS_BASE + ADICIONAL_DA_HORA_EXTRA_PONTOS_BASE), HORAS_DA_FOLHA * PONTOS_BASE);
}

/** Custo de um conserto adiado `semanas` semanas: cresce `pioraPorSemanaPontosBase` por semana, composto, arredondado uma vez. */
export function custoComPiora(custoCentavos, pioraPorSemanaPontosBase, semanas) {
  inteiroAPartirDeZero("custoCentavos", custoCentavos);
  inteiroAPartirDeZero("pioraPorSemanaPontosBase", pioraPorSemanaPontosBase);
  inteiroAPartirDeZero("semanas", semanas);
  const base = BigInt(PONTOS_BASE) ** BigInt(semanas);
  return Number(dividirArredondando(BigInt(custoCentavos) * BigInt(PONTOS_BASE + pioraPorSemanaPontosBase) ** BigInt(semanas), base));
}

/** Semanas de piora de um leve ignorado por `semanasDeEspera`: a piora para depois das `vezes` do seIgnorado. */
export function semanasDePiora(seIgnorado, semanasDeEspera) {
  inteiroAPartirDeZero("semanasDeEspera", semanasDeEspera);
  return Math.min(semanasDeEspera, seIgnorado.vezes * SEMANAS_DO_PERIODO[seIgnorado.por]);
}

const SEM_PIORA = Object.freeze({ pioraPorSemanaPontosBase: 0, semanas: 0 });

/**
 * Custo cobrado de uma parcela (`{ custoCentavos, escala, diasDeTrabalho?,
 * horasExtras? }`) numa dificuldade, numa conta só e com um arredondamento, no
 * fim: o custo com a intensidade (só no imprevisto), depois a piora composta
 * da espera (`{ pioraPorSemanaPontosBase, semanas }`, só no custo), mais os
 * dias de trabalho perdidos e menos as horas extras, pela renda da dificuldade.
 */
export function custoCobrado(parcela, idDaDificuldade, piora = SEM_PIORA) {
  const { rendaCentavos, eventos } = dificuldade(idDaDificuldade);
  const { pioraPorSemanaPontosBase, semanas } = piora;
  inteiroAPartirDeZero("pioraPorSemanaPontosBase", pioraPorSemanaPontosBase);
  inteiroAPartirDeZero("semanas", semanas);
  const intensidade = parcela.escala === "imprevisto" && parcela.custoCentavos > 0 ? eventos.intensidadePontosBase : PONTOS_BASE;
  const pb = BigInt(PONTOS_BASE);
  const denominadorDoCusto = pb ** BigInt(semanas + 1);
  const custo = BigInt(parcela.custoCentavos) * BigInt(intensidade) * BigInt(PONTOS_BASE + pioraPorSemanaPontosBase) ** BigInt(semanas);
  const falta = BigInt(rendaCentavos) * BigInt(DIAS_DESCONTADOS_POR_FALTA * (parcela.diasDeTrabalho ?? 0));
  const horaExtra = BigInt(rendaCentavos) * BigInt(parcela.horasExtras ?? 0) * BigInt(PONTOS_BASE + ADICIONAL_DA_HORA_EXTRA_PONTOS_BASE);
  const dias = BigInt(DIAS_DA_FOLHA);
  const horas = BigInt(HORAS_DA_FOLHA) * pb;
  const numerador = custo * dias * horas + falta * denominadorDoCusto * horas - horaExtra * denominadorDoCusto * dias;
  return Number(dividirArredondando(numerador, denominadorDoCusto * dias * horas));
}

/**
 * A energia que um evento pede numa semana (`gasta`, de 0 para cima) e o custo
 * dela: até o limite da semana, sai da energia; toda ela, dentro ou acima do
 * limite, tira bem-estar, -1 a cada 10 ou fração (o cansaço). A mesma conta no
 * resumo e no robô: `{ energia, bemEstar }`.
 */
export function energiaDaSemana(gasta) {
  inteiroAPartirDeZero("A energia gasta", gasta);
  return { energia: Math.min(gasta, LIMITE_DE_ENERGIA_DA_SEMANA), bemEstar: gasta === 0 ? 0 : -Math.ceil(gasta / ENERGIA_POR_PONTO_DE_BEM_ESTAR) };
}

/** Semanas em que o que se repete cai, da semana do evento (`inicio`) até `fim`: começa no período seguinte. */
export function semanasDoRepetido(aoLongoDoTempo, inicio = 1, fim = inicio + HORIZONTE_SEMANAS - 1) {
  if (aoLongoDoTempo === null) return [];
  const periodo = SEMANAS_DO_PERIODO[aoLongoDoTempo.por];
  const semanas = [];
  for (let semana = inicio + periodo; semana <= fim; semana += periodo) {
    if (aoLongoDoTempo.vezes !== ATE_RESOLVER && semanas.length >= aoLongoDoTempo.vezes) break;
    semanas.push(semana);
  }
  return semanas;
}

/**
 * As parcelas certas de uma opção validada numa dificuldade, semana a semana
 * (de `inicio`, a semana do evento, até `fim`, a última da janela de 6 meses):
 * `{ semana, custoCentavos, saude, energia, bemEstar, repetido }`, com o custo
 * já cobrado; e os riscos: `{ inicio, chancePontosBase, emAteSemanas,
 * custoCentavos, bemEstar }`. `piora` é a da espera (só no custo de hoje da
 * opção escolhida depois de ignorar um leve). A opção de ignorar traz o que
 * vem depois.
 */
export function parcelasDaOpcao(opcao, idDaDificuldade, inicio = 1, fim = inicio + HORIZONTE_SEMANAS - 1, piora = SEM_PIORA) {
  const parcelas = [];
  const riscos = [];
  const fimDasSolucoes = opcao.depois ? Math.min(fim, opcao.depois.naSemana - 1) : fim;
  const somar = (semana, { custoCentavos = 0, saude = 0, energia = 0, bemEstar = 0 }, repetido = false) => {
    if (semana <= fim) parcelas.push({ semana, custoCentavos, saude, energia, bemEstar, repetido });
  };
  const { agora } = opcao;
  somar(inicio, { custoCentavos: custoCobrado(agora, idDaDificuldade, piora), saude: agora.saude, energia: agora.energia, bemEstar: agora.bemEstar });
  const longo = opcao.aoLongoDoTempo;
  if (longo !== null) {
    const custo = custoCobrado(longo, idDaDificuldade);
    for (const semana of semanasDoRepetido(longo, inicio, fim)) somar(semana, { custoCentavos: custo, saude: longo.saude, energia: longo.energia, bemEstar: longo.bemEstar }, true);
  }
  for (const { solucao } of Object.values(opcao.necessidades)) {
    const custo = custoCobrado(solucao, idDaDificuldade);
    const ultima = solucao.semanas === ATE_RESOLVER ? fimDasSolucoes : Math.min(fimDasSolucoes, inicio + solucao.semanas - 1);
    for (let semana = inicio; semana <= ultima; semana += 1) somar(semana, { custoCentavos: custo, energia: solucao.energia, bemEstar: solucao.bemEstar });
  }
  if (opcao.risco !== null) {
    const { chancePontosBase, emAteSemanas, bemEstar } = opcao.risco;
    riscos.push({ inicio, chancePontosBase, emAteSemanas, custoCentavos: custoCobrado(opcao.risco, idDaDificuldade), bemEstar });
  }
  if (opcao.depois && opcao.depois.naSemana <= fim) {
    const seguinte = parcelasDaOpcao(opcao.depois.opcao, idDaDificuldade, opcao.depois.naSemana, fim, opcao.depois.piora);
    parcelas.push(...seguinte.parcelas);
    riscos.push(...seguinte.riscos);
  }
  return { parcelas, riscos };
}

/** Meses da janela em que o que fica quebrado tira bem-estar (o núcleo cobra no começo de cada mês seguinte). */
function mesesQuebrado(opcao) {
  if (opcao.deixaQuebrado) return HORIZONTE_MESES - 1;
  return opcao.depois ? mesesQuebrado(opcao.depois.opcao) : 0;
}

/**
 * A meta que a opção abre (1) ou não (0): o ganho que fica fora dos 6 meses
 * (o curso técnico abre a chance de emprego melhor, núcleo 7). É um eixo da
 * dominância: a opção que abre uma meta não perde só por custar agora.
 */
export const metaAberta = (opcao) => (opcao.abreMeta === null ? 0 : 1);

/** Valor esperado pela chance (pontos-base), com o arredondamento único. */
const peloRisco = (chancePontosBase, valor) => arredondar(BigInt(chancePontosBase) * BigInt(valor), PONTOS_BASE);

/**
 * Resumo de uma opção validada nos 6 meses, numa dificuldade, nos eixos da
 * dominância: `imediatoCentavos` (o que sai na semana do evento, pelo preço
 * cheio), `totalCentavos` (tudo nos 6 meses, com o risco pela chance), `saude`,
 * `energia` (até o limite de cada semana), `bemEstarCentesimos` (em
 * centésimos de ponto: o risco pela chance, a coisa quebrada e o cansaço da
 * energia) e `metaAberta` (1 se a opção abre uma meta). À parte,
 * `repetidoCentavos` (o que se repete nos 6 meses, como a luz que a geladeira
 * nova economiza) e `necessidades` (`{ necessidade: -1, 0
 * ou 1 }`, o rótulo, que não entra na dominância). Custo negativo é ganho.
 */
export function resumoDaOpcao(opcao, { dificuldade: idDaDificuldade = "normal" } = {}) {
  const { parcelas, riscos } = parcelasDaOpcao(opcao, idDaDificuldade);
  const resumo = { imediatoCentavos: 0, totalCentavos: 0, repetidoCentavos: 0, saude: 0, energia: 0, bemEstarCentesimos: 0 };
  const energiaPorSemana = new Map();
  let bemEstar = mesesQuebrado(opcao) * VALORES_DO_BEM_ESTAR.quebrado.valor;
  for (const parcela of parcelas) {
    if (parcela.semana === 1) resumo.imediatoCentavos += parcela.custoCentavos;
    if (parcela.repetido) resumo.repetidoCentavos += parcela.custoCentavos;
    resumo.totalCentavos += parcela.custoCentavos;
    resumo.saude += parcela.saude;
    bemEstar += parcela.bemEstar;
    energiaPorSemana.set(parcela.semana, (energiaPorSemana.get(parcela.semana) ?? 0) - parcela.energia);
  }
  for (const gasta of energiaPorSemana.values()) {
    const semana = energiaDaSemana(gasta);
    resumo.energia -= semana.energia;
    bemEstar += semana.bemEstar;
  }
  resumo.bemEstarCentesimos = bemEstar * 100;
  for (const risco of riscos) {
    resumo.totalCentavos += peloRisco(risco.chancePontosBase, risco.custoCentavos);
    resumo.bemEstarCentesimos += peloRisco(risco.chancePontosBase, risco.bemEstar * 100);
  }
  resumo.metaAberta = metaAberta(opcao);
  resumo.necessidades = Object.fromEntries(Object.entries(opcao.necessidades).map(([necessidade, { fica }]) => [necessidade, COMO_FICA[fica]]));
  return resumo;
}

/** Total esperado de uma opção (como no resumo), a partir de `inicio` e com a piora da espera, para escolher o conserto mais barato. */
function totalEsperado(opcao, idDaDificuldade, inicio, fim, piora) {
  const { parcelas, riscos } = parcelasDaOpcao(opcao, idDaDificuldade, inicio, fim, piora);
  return parcelas.reduce((soma, p) => soma + p.custoCentavos, 0) + riscos.reduce((soma, r) => soma + peloRisco(r.chancePontosBase, r.custoCentavos), 0);
}

/**
 * A opção de ignorar um evento leve validado (`eventos` é a lista validada,
 * para achar o urgente em que ele vira), com o texto do arquivo: a partir da
 * semana `inicio`, espera `vezes` períodos piorando a saúde e o bem-estar, com
 * a solução de cada necessidade enquanto espera; no fim, vira o urgente
 * (resolvido pela opção mais barata que conserta, na dificuldade, com o custo
 * de hoje dela piorado pelas semanas de espera), fica quebrado ou passa. Null
 * para quem não é leve.
 */
export function opcaoDeIgnorar(evento, eventos, { dificuldade: idDaDificuldade = "normal", inicio = 1 } = {}) {
  const ignorado = evento.seIgnorado;
  if (evento.tipo !== "leve" || ignorado === null) return null;
  const espera = ignorado.vezes * SEMANAS_DO_PERIODO[ignorado.por];
  const fim = inicio + HORIZONTE_SEMANAS - 1;
  let depois = null;
  if (ignorado.depois === "vira_evento" && espera < HORIZONTE_SEMANAS) {
    const urgente = eventos.find((e) => e.id === ignorado.viraEvento);
    const naSemana = inicio + espera;
    const piora = { pioraPorSemanaPontosBase: ignorado.pioraPorSemanaPontosBase, semanas: semanasDePiora(ignorado, espera) };
    const total = (o) => totalEsperado(o, idDaDificuldade, naSemana, fim, piora);
    const maisBarata = urgente.opcoes.filter((o) => !o.deixaQuebrado).reduce((melhor, o) => (total(o) < total(melhor) ? o : melhor));
    depois = { naSemana, evento: urgente.id, opcao: maisBarata, piora };
  }
  return {
    id: ID_DE_IGNORAR,
    texto: ignorado.texto,
    agora: { custoCentavos: 0, escala: "tabela", natureza: "nenhum", diasDeTrabalho: 0, horasExtras: 0, saude: 0, energia: 0, bemEstar: 0 },
    aoLongoDoTempo: { custoCentavos: 0, escala: "tabela", natureza: "nenhum", saude: ignorado.saude, energia: 0, bemEstar: ignorado.bemEstar, por: ignorado.por, vezes: ignorado.vezes },
    risco: null,
    deixaQuebrado: ignorado.depois === "fica_quebrado",
    abreMeta: null,
    origem: null,
    necessidades: ignorado.necessidades,
    depois,
  };
}

/** As opções que o jogador tem num evento validado, a partir da semana `inicio`: as do arquivo e, no leve, a de ignorar. */
export function opcoesDoEvento(evento, eventos, opcoes = {}) {
  const ignorar = opcaoDeIgnorar(evento, eventos, opcoes);
  return ignorar === null ? [...evento.opcoes] : [...evento.opcoes, ignorar];
}

/**
 * Eixos da dominância, com o lado que é melhor: o custo na semana do evento,
 * o custo total esperado em 6 meses, a saúde, a energia, o bem-estar e a meta
 * que a opção abre. O
 * rótulo da necessidade (melhor, igual ou pior) não entra: o que a necessidade
 * custa já está nos números, pela solução dela.
 */
export const EIXOS_DA_DOMINANCIA = Object.freeze([
  Object.freeze(["imediatoCentavos", "menor"]),
  Object.freeze(["totalCentavos", "menor"]),
  Object.freeze(["saude", "maior"]),
  Object.freeze(["energia", "maior"]),
  Object.freeze(["bemEstarCentesimos", "maior"]),
  Object.freeze(["metaAberta", "maior"]),
]);

/**
 * Eixos em que `a` é estritamente melhor que `b`, ou null se `b` é melhor em
 * algum: `a` domina `b` quando a lista não é null nem vazia. `eixos` é uma
 * lista de [nome, "maior" ou "menor"].
 */
export function eixosEmQueVence(a, b, eixos) {
  const melhores = [];
  for (const [eixo, lado] of eixos) {
    const diferenca = lado === "maior" ? a[eixo] - b[eixo] : b[eixo] - a[eixo];
    if (diferenca < 0) return null;
    if (diferenca > 0) melhores.push(eixo);
  }
  return melhores;
}

/** Pares dominantes entre resumos `{ id → resumo }`: `[{ dominante, dominada, eixos }]`, na ordem das opções. */
export function dominanciasEntre(resumos, eixos) {
  const ids = Object.keys(resumos);
  const pares = [];
  for (const dominante of ids) {
    for (const dominada of ids) {
      if (dominante === dominada) continue;
      const vence = eixosEmQueVence(resumos[dominante], resumos[dominada], eixos);
      if (vence !== null && vence.length > 0) pares.push({ dominante, dominada, eixos: vence });
    }
  }
  return pares;
}

/** A lição marcada no evento para o par que vale na dificuldade e na medida (MEDIDAS_DA_DOMINANCIA), ou undefined. */
export function licaoDoPar(evento, { dominante, dominada }, { dificuldade: idDaDificuldade, medida }) {
  return evento.licoes.find((l) => l.dominante === dominante && l.dominada === dominada && l.licao.dificuldades.includes(idDaDificuldade) && l.licao.medidas.includes(medida));
}

/** Separa os pares que contam dos que são uma lição marcada para a dificuldade e a medida: `{ contam, licoes }`. */
export function separarLicoes(evento, pares, onde) {
  const ehLicao = (par) => licaoDoPar(evento, par, onde) !== undefined;
  return { contam: pares.filter((p) => !ehLicao(p)), licoes: pares.filter(ehLicao) };
}

/**
 * Pares dominantes de um evento validado numa dificuldade, pelo resumo de 6
 * meses, com a opção de ignorar no leve: `{ contam, licoes }` (os pares que são
 * a lição do evento nesta dificuldade, no resumo, saem da contagem).
 */
export function dominanciasDoEvento(evento, eventos, { dificuldade: idDaDificuldade = "normal" } = {}) {
  const opcoes = opcoesDoEvento(evento, eventos, { dificuldade: idDaDificuldade });
  const resumos = Object.fromEntries(opcoes.map((o) => [o.id, resumoDaOpcao(o, { dificuldade: idDaDificuldade })]));
  return separarLicoes(evento, dominanciasEntre(resumos, EIXOS_DA_DOMINANCIA), { dificuldade: idDaDificuldade, medida: "resumo" });
}
