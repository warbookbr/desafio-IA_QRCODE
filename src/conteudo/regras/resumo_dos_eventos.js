// Resumo de uma opção de evento em 6 meses e a dominância entre opções
// (conteúdo, etapa 4). O custo cobrado de cada parcela (hoje, cada vez do que
// se repete, cada semana de uma solução, o risco) sai de uma conta só, a mesma
// que o robô dos eventos cobra e que o núcleo vai cobrar: o imprevisto com a
// intensidade da dificuldade, arredondado para cima ao real uma vez por
// parcela; o preço de tabela igual em toda dificuldade; o dia de trabalho
// perdido pela renda da dificuldade (1/30 do salário e o descanso semanal
// remunerado). O risco entra no total pela chance, em pontos-base, com conta
// inteira e um arredondamento só. A energia acima do limite da semana vira
// bem-estar (-1 a cada 10) até a etapa 6 do núcleo. O leve ignorado é uma
// opção implícita: piora a cada período e depois vira urgente, fica quebrado
// ou passa. Plano da etapa 4.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { DIFICULDADES } from "../../nucleo/regras/valores_da_dificuldade.js";
import { VALORES_DO_BEM_ESTAR } from "../../nucleo/regras/valores_do_bem_estar.js";
import { MULTIPLO_DO_PRECO } from "./bens.js";
import { ATE_RESOLVER, COMO_FICA, DIFICULDADES_IDS, HORIZONTE_MESES, HORIZONTE_SEMANAS, ID_DE_IGNORAR, SEMANAS_DO_PERIODO } from "./eventos.js";

const PONTOS_BASE = 10000;

/** Dias do mês na folha (o desconto da falta é 1/30 do salário). */
export const DIAS_DA_FOLHA = 30;
/** A falta sem justificativa tira o dia e o descanso semanal remunerado: 2 dias de salário. */
export const DIAS_DESCONTADOS_POR_FALTA = 2;

/**
 * Limite de energia de uma semana para os eventos: a energia da semana na
 * faixa regular de saúde (80 por mês, 20 por semana; núcleo, etapa 5). O que
 * passar disso vira bem-estar no resumo, -1 a cada 10, até a etapa 6 do núcleo.
 */
export const LIMITE_DE_ENERGIA_DA_SEMANA = 20;
export const ENERGIA_POR_PONTO_DE_BEM_ESTAR = 10;

const dificuldade = (id) => {
  if (!DIFICULDADES_IDS.includes(id)) throw new RangeError(`A dificuldade ${JSON.stringify(id)} não existe; use ${DIFICULDADES_IDS.join(", ")}.`);
  return DIFICULDADES[id];
};

/**
 * Custo com a intensidade da dificuldade (pontos-base: 12500 é 125%),
 * arredondado para cima ao real. Ganho (custo negativo) e zero não mudam: a
 * intensidade pesa nos custos (docs/JOGO.md).
 */
export function custoComIntensidade(custoCentavos, intensidadePontosBase) {
  if (custoCentavos <= 0) return custoCentavos;
  return Math.ceil((custoCentavos * intensidadePontosBase) / PONTOS_BASE / MULTIPLO_DO_PRECO) * MULTIPLO_DO_PRECO;
}

/**
 * O que a família perde por dias de falta sem justificativa: cada dia tira
 * 1/30 do salário e o descanso semanal remunerado (2/30), para cima ao
 * centavo, numa conta só.
 */
export function custoDaFalta(rendaCentavos, dias = 1) {
  if (!Number.isSafeInteger(rendaCentavos) || rendaCentavos < 0) throw new RangeError(`A renda precisa ser um inteiro de centavos; recebi ${String(rendaCentavos)}.`);
  if (!Number.isSafeInteger(dias) || dias < 0) throw new RangeError(`Os dias precisam ser um inteiro a partir de 0; recebi ${String(dias)}.`);
  return Math.ceil((rendaCentavos * DIAS_DESCONTADOS_POR_FALTA * dias) / DIAS_DA_FOLHA);
}

/**
 * Custo cobrado de uma parcela (`{ custoCentavos, escala, diasDeTrabalho? }`)
 * numa dificuldade: o imprevisto com a intensidade, a tabela igual, mais os
 * dias de trabalho perdidos pela renda da dificuldade.
 */
export function custoCobrado(parcela, idDaDificuldade) {
  const { rendaCentavos, eventos } = dificuldade(idDaDificuldade);
  const base = parcela.escala === "imprevisto" ? custoComIntensidade(parcela.custoCentavos, eventos.intensidadePontosBase) : parcela.custoCentavos;
  return base + custoDaFalta(rendaCentavos, parcela.diasDeTrabalho ?? 0);
}

/**
 * Custo de um conserto adiado: cresce `pioraPorSemanaPontosBase` a cada
 * semana, composto, e arredonda para cima ao centavo uma vez só (conta inteira).
 */
export function custoComPiora(custoCentavos, pioraPorSemanaPontosBase, semanas) {
  for (const [nome, valor] of [["custoCentavos", custoCentavos], ["pioraPorSemanaPontosBase", pioraPorSemanaPontosBase], ["semanas", semanas]]) {
    if (!Number.isSafeInteger(valor) || valor < 0) throw new RangeError(`${nome} precisa ser um inteiro a partir de 0; recebi ${String(valor)}.`);
  }
  const base = BigInt(PONTOS_BASE) ** BigInt(semanas);
  const numerador = BigInt(custoCentavos) * BigInt(PONTOS_BASE + pioraPorSemanaPontosBase) ** BigInt(semanas);
  return Number((numerador + base - 1n) / base);
}

/** Quantas vezes o que se repete cabe na janela a partir da semana `inicio`. */
export function vezesNaJanela(aoLongoDoTempo, inicio = 1) {
  if (aoLongoDoTempo === null) return 0;
  const periodo = SEMANAS_DO_PERIODO[aoLongoDoTempo.por];
  const cabem = Math.floor((HORIZONTE_SEMANAS - inicio) / periodo) + 1;
  return aoLongoDoTempo.vezes === ATE_RESOLVER ? cabem : Math.min(aoLongoDoTempo.vezes, cabem);
}

const semanasDaSolucao = (solucao, inicio, fim) => (solucao.semanas === ATE_RESOLVER ? fim - inicio + 1 : Math.min(solucao.semanas, fim - inicio + 1));

/**
 * As parcelas certas de uma opção validada numa dificuldade, semana a semana
 * (1 a 24): `{ semana, custoCentavos, saude, energia, bemEstar }`, com o custo
 * já cobrado; e os riscos: `{ inicio, chancePontosBase, emAteSemanas,
 * custoCentavos, bemEstar }`. A opção de ignorar traz o que vem depois.
 */
export function parcelasDaOpcao(opcao, idDaDificuldade, inicio = 1) {
  const parcelas = [];
  const riscos = [];
  const fim = opcao.depois ? opcao.depois.naSemana - 1 : HORIZONTE_SEMANAS;
  const somar = (semana, { custoCentavos = 0, saude = 0, energia = 0, bemEstar = 0 }) => {
    if (semana <= HORIZONTE_SEMANAS) parcelas.push({ semana, custoCentavos, saude, energia, bemEstar });
  };
  const { agora } = opcao;
  somar(inicio, { custoCentavos: custoCobrado(agora, idDaDificuldade), saude: agora.saude, energia: agora.energia, bemEstar: agora.bemEstar });
  const longo = opcao.aoLongoDoTempo;
  if (longo !== null) {
    const custo = custoCobrado(longo, idDaDificuldade);
    for (let vez = 0; vez < vezesNaJanela(longo, inicio); vez += 1) {
      somar(inicio + vez * SEMANAS_DO_PERIODO[longo.por], { custoCentavos: custo, saude: longo.saude, energia: longo.energia, bemEstar: longo.bemEstar });
    }
  }
  for (const { solucao } of Object.values(opcao.necessidades)) {
    const custo = custoCobrado(solucao, idDaDificuldade);
    for (let s = 0; s < semanasDaSolucao(solucao, inicio, fim); s += 1) somar(inicio + s, { custoCentavos: custo, energia: solucao.energia });
  }
  if (opcao.risco !== null) {
    const { chancePontosBase, emAteSemanas, bemEstar } = opcao.risco;
    riscos.push({ inicio, chancePontosBase, emAteSemanas, custoCentavos: custoCobrado(opcao.risco, idDaDificuldade), bemEstar });
  }
  if (opcao.depois) {
    const seguinte = parcelasDaOpcao(opcao.depois.opcao, idDaDificuldade, opcao.depois.naSemana);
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

const SEM_RESUMO = Object.freeze({ imediatoCentavos: 0, totalCentavos: 0, saude: 0, energia: 0, bemEstarCentesimos: 0 });

/**
 * Resumo de uma opção validada nos 6 meses, numa dificuldade, nos eixos da
 * dominância: `imediatoCentavos` (o que sai na semana do evento),
 * `totalCentavos` (tudo nos 6 meses, com o risco pela chance), `saude`,
 * `energia` (até o limite de cada semana), `bemEstarCentesimos` (em centésimos
 * de ponto: o risco pela chance, a coisa quebrada e a energia acima do limite)
 * e `necessidades` (`{ necessidade: -1, 0 ou 1 }`). Custo negativo é ganho.
 */
export function resumoDaOpcao(opcao, { dificuldade: idDaDificuldade = "normal" } = {}) {
  const { parcelas, riscos } = parcelasDaOpcao(opcao, idDaDificuldade);
  const resumo = { ...SEM_RESUMO };
  const energiaPorSemana = new Map();
  let bemEstar = mesesQuebrado(opcao) * VALORES_DO_BEM_ESTAR.quebrado.valor;
  for (const parcela of parcelas) {
    if (parcela.semana === 1) resumo.imediatoCentavos += parcela.custoCentavos;
    resumo.totalCentavos += parcela.custoCentavos;
    resumo.saude += parcela.saude;
    bemEstar += parcela.bemEstar;
    energiaPorSemana.set(parcela.semana, (energiaPorSemana.get(parcela.semana) ?? 0) - parcela.energia);
  }
  for (const gasta of energiaPorSemana.values()) {
    const dentro = Math.min(gasta, LIMITE_DE_ENERGIA_DA_SEMANA);
    resumo.energia -= dentro;
    bemEstar -= Math.ceil((gasta - dentro) / ENERGIA_POR_PONTO_DE_BEM_ESTAR);
  }
  resumo.bemEstarCentesimos = bemEstar * 100;
  for (const risco of riscos) {
    resumo.totalCentavos += Math.round((risco.chancePontosBase * risco.custoCentavos) / PONTOS_BASE);
    resumo.bemEstarCentesimos += Math.round((risco.chancePontosBase * risco.bemEstar * 100) / PONTOS_BASE);
  }
  resumo.necessidades = Object.fromEntries(Object.entries(opcao.necessidades).map(([necessidade, { fica }]) => [necessidade, COMO_FICA[fica]]));
  return resumo;
}

/**
 * A opção de ignorar um evento leve validado (`eventos` é a lista validada,
 * para achar o urgente em que ele vira): espera `vezes` períodos piorando a
 * saúde e o bem-estar, com a solução de cada necessidade enquanto espera; no
 * fim, vira o urgente (resolvido pela opção mais barata que conserta, na
 * dificuldade), fica quebrado ou passa. Null para quem não é leve.
 */
export function opcaoDeIgnorar(evento, eventos, { dificuldade: idDaDificuldade = "normal" } = {}) {
  const ignorado = evento.seIgnorado;
  if (evento.tipo !== "leve" || ignorado === null) return null;
  const espera = ignorado.vezes * SEMANAS_DO_PERIODO[ignorado.por];
  let depois = null;
  if (ignorado.depois === "vira_evento" && espera < HORIZONTE_SEMANAS) {
    const urgente = eventos.find((e) => e.id === ignorado.viraEvento);
    const queConsertam = urgente.opcoes.filter((o) => !o.deixaQuebrado);
    const total = (o) => resumoDaOpcao(o, { dificuldade: idDaDificuldade }).totalCentavos;
    const maisBarata = queConsertam.reduce((melhor, o) => (total(o) < total(melhor) ? o : melhor));
    depois = { naSemana: 1 + espera, evento: urgente.id, opcao: maisBarata };
  }
  return {
    id: ID_DE_IGNORAR,
    texto: "Deixar para depois",
    agora: { custoCentavos: 0, escala: "tabela", diasDeTrabalho: 0, saude: 0, energia: 0, bemEstar: 0 },
    aoLongoDoTempo: { custoCentavos: 0, escala: "tabela", saude: ignorado.saude, energia: 0, bemEstar: ignorado.bemEstar, por: ignorado.por, vezes: ignorado.vezes },
    risco: null,
    deixaQuebrado: ignorado.depois === "fica_quebrado",
    abreMeta: null,
    origem: null,
    necessidades: ignorado.necessidades,
    depois,
  };
}

/** As opções que o jogador tem num evento validado: as do arquivo e, no leve, a de ignorar. */
export function opcoesDoEvento(evento, eventos, opcoes = {}) {
  const ignorar = opcaoDeIgnorar(evento, eventos, opcoes);
  return ignorar === null ? [...evento.opcoes] : [...evento.opcoes, ignorar];
}

/**
 * Eixos da dominância de um evento, com o lado que é melhor: o custo na semana
 * do evento, o custo total esperado em 6 meses, a saúde, a energia, o
 * bem-estar e cada necessidade afetada, uma por uma (sem compensar uma com outra).
 */
export const EIXOS_DA_DOMINANCIA = Object.freeze([
  Object.freeze(["imediatoCentavos", "menor"]),
  Object.freeze(["totalCentavos", "menor"]),
  Object.freeze(["saude", "maior"]),
  Object.freeze(["energia", "maior"]),
  Object.freeze(["bemEstarCentesimos", "maior"]),
]);

export const eixosDoEvento = (evento, base = EIXOS_DA_DOMINANCIA) => [...base, ...evento.afeta.map((necessidade) => [`necessidades.${necessidade}`, "maior"])];

const ler = (resumo, eixo) => (eixo.startsWith("necessidades.") ? resumo.necessidades[eixo.slice("necessidades.".length)] : resumo[eixo]);

/**
 * Eixos em que `a` é estritamente melhor que `b`, ou null se `b` é melhor em
 * algum: `a` domina `b` quando a lista não é null nem vazia. `eixos` é uma
 * lista de [nome, "maior" ou "menor"]; "necessidades.x" lê a necessidade x.
 */
export function eixosEmQueVence(a, b, eixos) {
  const melhores = [];
  for (const [eixo, lado] of eixos) {
    const diferenca = lado === "maior" ? ler(a, eixo) - ler(b, eixo) : ler(b, eixo) - ler(a, eixo);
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

/** O par é uma lição marcada no evento (`licoes`, com a justificativa)? */
export const ehLicao = (evento, { dominante, dominada }) => evento.licoes.some((l) => l.dominante === dominante && l.dominada === dominada);

/**
 * Pares dominantes de um evento validado numa dificuldade, pelo resumo de 6
 * meses, com a opção de ignorar no leve: `{ contam, licoes }` (os pares que são
 * a lição do evento saem da contagem).
 */
export function dominanciasDoEvento(evento, eventos, { dificuldade: idDaDificuldade = "normal" } = {}) {
  const opcoes = opcoesDoEvento(evento, eventos, { dificuldade: idDaDificuldade });
  const resumos = Object.fromEntries(opcoes.map((o) => [o.id, resumoDaOpcao(o, { dificuldade: idDaDificuldade })]));
  const pares = dominanciasEntre(resumos, eixosDoEvento(evento));
  return { contam: pares.filter((p) => !ehLicao(evento, p)), licoes: pares.filter((p) => ehLicao(evento, p)) };
}
