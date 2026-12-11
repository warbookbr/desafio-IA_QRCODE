// Catálogo de eventos (conteúdo, etapa 4): urgentes (pausam o jogo: saúde,
// quebra grave e segurança), leves (podem esperar, mas pioram, e dizem o que
// acontece se forem ignorados) e oportunidades (um balão que não pausa, some
// no fim do prazo e sempre deixa passar sem custo). Cada evento tem 2 ou 3
// opções que dizem antes da escolha o custo de hoje (com a escala: imprevisto,
// que a dificuldade pesa, ou preço de tabela, que não muda), o custo ao longo
// do tempo, o risco, os efeitos em saúde, energia e bem-estar e como fica cada
// necessidade da família, com a solução concreta e o custo dela (docs/JOGO.md,
// "Regras das opções"). Aqui ficam o formato, a validação (`dados/eventos.json`,
// ligada ao catálogo dos bens), a casa inicial de cada dificuldade em bens, os
// eventos possíveis num mês e o sorteio por semente. O resumo de uma opção em
// 6 meses e a dominância ficam em resumo_dos_eventos.js; o gate (marca, dado
// pessoal, tom e dominância), em gate_conteudo.js. Plano da etapa 4.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import { criarValidacao, igual, inteiro, objeto, texto } from "../../nucleo/contrato/validacao.js";
import { DIFICULDADES } from "../../nucleo/regras/valores_da_dificuldade.js";
import { ESCALAS, ID, NATUREZAS_DO_CUSTO, ehObjetoSimples, errosDaEscala, listaDe, reais, umDe, validarOrigem } from "./bens.js";
import { caminhoDoProduto } from "./produtos.js";

export const VERSAO_EVENTOS = 2;

export const TIPOS_DE_EVENTO = Object.freeze({
  urgente: "Pausa o jogo até a escolha (saúde, quebra grave e segurança)",
  leve: "Pode esperar, mas piora",
  oportunidade: "Um balão que não pausa e some no fim do prazo",
});

/**
 * Por que um urgente pausa o jogo (decisão 003, D: só saúde, quebra grave e
 * segurança), com os temas em que cada motivo vale. O evento que não é urgente
 * tem `urgencia` null.
 */
export const URGENCIAS = Object.freeze({
  saude: Object.freeze({ nome: "Saúde", temas: Object.freeze(["saude"]) }),
  quebra_grave: Object.freeze({ nome: "Quebra grave", temas: Object.freeze(["casa", "eletrodomesticos", "carro"]) }),
  seguranca: Object.freeze({ nome: "Segurança", temas: Object.freeze(["casa", "eletrodomesticos", "carro"]) }),
});

/** No máximo 40% dos eventos do catálogo são urgentes (pontos-base). */
export const URGENTES_NO_MAXIMO_PONTOS_BASE = 4000;

/** Prazo de uma oportunidade, em semanas: expira no fim da semana (decisão 003, D). */
export const PRAZO_DA_OPORTUNIDADE = Object.freeze({ minimo: 1, maximo: 1 });

export const TEMAS_DOS_EVENTOS = Object.freeze({
  casa: "Casa",
  eletrodomesticos: "Eletrodomésticos",
  carro: "Carro",
  saude: "Saúde",
  trabalho: "Trabalho",
  familia: "Família",
  promocao: "Promoções",
  oportunidade: "Oportunidades",
});

/** As necessidades da família que um evento pode afetar (docs/JOGO.md). */
export const NECESSIDADES = Object.freeze({ trabalho: "Trabalho", comida: "Comida", sono: "Sono", higiene: "Higiene" });

/** Como fica uma necessidade com a opção; a dominância compara necessidade por necessidade, sem somar. */
export const COMO_FICA = Object.freeze({ igual: 0, melhor: 1, pior: -1 });

/**
 * A solução de sempre: a necessidade segue como sempre, sem custo. Os rótulos
 * das soluções ficam no arquivo (`solucoes`), para o gate de textos ler.
 */
export const SOLUCAO_DE_SEMPRE = "como_sempre";

export { ESCALAS, NATUREZAS_DO_CUSTO };

/** Horas extras numa opção: de 0 a 16 (dois dias de trabalho). A hora vale a renda da dificuldade por 220 horas, com 50% a mais. */
export const HORAS_EXTRAS = Object.freeze({ minimo: 0, maximo: 16 });

/**
 * O mínimo que a solução de uma necessidade que fica pior custa, somada nas
 * semanas dela na janela (o "até resolver" conta a janela toda): R$ 10,00, um
 * dia de trabalho ou 2 pontos de bem-estar. Só energia não basta: a energia
 * dentro do limite da semana não muda nada no mês do núcleo.
 */
export const PESO_MINIMO_DA_PIOR = Object.freeze({ custoCentavos: 1000, diasDeTrabalho: 1, bemEstar: -2 });

/**
 * Onde a dominância é medida e onde uma lição pode valer: o resumo de soma
 * simples (o gate) e o robô com cada família (a que corta a cesta e a que
 * compra a cesta inteira).
 */
export const MEDIDAS_DA_DOMINANCIA = Object.freeze({
  resumo: "Resumo de 6 meses por soma simples (o gate)",
  robo_que_reage: "Robô do mês do núcleo, com a família que corta a cesta até a parte mínima",
  robo_que_nao_corta: "Robô do mês do núcleo, com a família que compra a cesta inteira",
});

/** Período do que se repete: semanas de cada um (o mês tem 4 semanas, docs/JOGO.md). */
export const SEMANAS_DO_PERIODO = Object.freeze({ semana: 1, mes: 4 });

/** Janela do resumo e da dominância: 6 meses, 24 semanas. */
export const HORIZONTE_MESES = 6;
export const HORIZONTE_SEMANAS = HORIZONTE_MESES * SEMANAS_DO_PERIODO.mes;

/** "Até resolver": o que se repete até o jogador resolver, contado na janela toda. */
export const ATE_RESOLVER = "ate_resolver";

/** O que acontece com o leve ignorado depois da última piora. */
export const DEPOIS_DE_IGNORAR = Object.freeze({
  vira_evento: "Vira um evento urgente",
  fica_quebrado: "Conta como coisa quebrada até resolver",
  passa: "Passa, com o custo da espera",
});

/** Id da opção implícita de ignorar um evento leve (nenhuma opção do arquivo pode usar). */
export const ID_DE_IGNORAR = "ignorar";

export const LIMITES_DOS_EFEITOS = Object.freeze({
  saude: Object.freeze({ minimo: -10, maximo: 10 }),
  // A energia de um evento só sai: o núcleo só dá energia pela saúde e pela cama.
  energia: Object.freeze({ minimo: -20, maximo: 0 }),
  bemEstar: Object.freeze({ minimo: -10, maximo: 10 }),
});

/** Dias de trabalho perdidos numa parcela: de 0 a 5 (uma semana). */
export const DIAS_DE_TRABALHO = Object.freeze({ minimo: 0, maximo: 5 });

/** Pesos de sorteio: um por dificuldade do núcleo, de 0 (não sai) a 10. */
export const PESO_MAXIMO = 10;
export const DIFICULDADES_IDS = Object.freeze(Object.keys(DIFICULDADES));

const descrever = (valor) => (typeof valor === "string" ? `o texto ${JSON.stringify(valor)}` : String(valor));

// Textos dos eventos: tamanho e sem algarismo (os números ficam nos campos).
function textoCurto({ minimo, maximo }) {
  const base = texto({ maximo });
  return (valor, caminho) => {
    const erros = base(valor, caminho);
    if (erros.length > 0) return erros;
    if (valor.length < minimo) return [`${caminho}: precisa ter pelo menos ${minimo} caracteres; recebi ${valor.length}.`];
    return /\d/.test(valor) ? [`${caminho}: não pode ter algarismo; os números ficam nos campos do evento.`] : [];
  };
}
export const TAMANHOS = Object.freeze({
  titulo: Object.freeze([3, 40]),
  texto: Object.freeze([20, 160]),
  opcao: Object.freeze([3, 40]),
  necessidade: Object.freeze([10, 100]),
  risco: Object.freeze([10, 100]),
  motivo: Object.freeze([20, 200]),
  solucao: Object.freeze([3, 40]),
});
const tamanho = (nome) => textoCurto({ minimo: TAMANHOS[nome][0], maximo: TAMANHOS[nome][1] });

const efeitos = {
  saude: inteiro(LIMITES_DOS_EFEITOS.saude),
  energia: inteiro(LIMITES_DOS_EFEITOS.energia),
  bemEstar: inteiro(LIMITES_DOS_EFEITOS.bemEstar),
};
const custo = { custoCentavos: reais(), escala: umDe(ESCALAS), natureza: umDe(NATUREZAS_DO_CUSTO) };
const dias = { diasDeTrabalho: inteiro(DIAS_DE_TRABALHO) };
const comEscala = (validar) => (valor, caminho) => {
  const erros = validar(valor, caminho);
  return erros.length > 0 ? erros : errosDaEscala(valor, caminho);
};
const camposDoAgora = comEscala(objeto({ ...custo, ...dias, horasExtras: inteiro(HORAS_EXTRAS), ...efeitos }));

function vezes(valor, caminho) {
  if (valor === ATE_RESOLVER) return [];
  return Number.isSafeInteger(valor) && valor >= 1 ? [] : [`${caminho}: precisa ser um inteiro a partir de 1 ou "ate_resolver"; recebi ${descrever(valor)}.`];
}
const camposDoAoLongo = comEscala(objeto({ ...custo, ...efeitos, por: umDe(SEMANAS_DO_PERIODO), vezes }));

function validarAoLongo(valor, caminho, deixaQuebrado) {
  if (valor === null) return [];
  const erros = camposDoAoLongo(valor, caminho);
  if (erros.length > 0) return erros;
  if (valor.custoCentavos === 0 && valor.saude === 0 && valor.energia === 0 && valor.bemEstar === 0) {
    erros.push(`${caminho}: não muda nada; use null.`);
  }
  const maximo = HORIZONTE_SEMANAS / SEMANAS_DO_PERIODO[valor.por];
  if (valor.vezes !== ATE_RESOLVER && valor.vezes > maximo) erros.push(`${caminho}.vezes: cabe no máximo ${maximo} vezes em 6 meses; recebi ${valor.vezes}.`);
  if (deixaQuebrado === true && valor.vezes !== ATE_RESOLVER) erros.push(`${caminho}.vezes: o que fica quebrado vale até resolver; use "ate_resolver".`);
  return erros;
}

const camposDoRisco = comEscala(
  objeto({
    chancePontosBase: inteiro({ minimo: 1, maximo: 9999 }),
    emAteSemanas: inteiro({ minimo: 1, maximo: HORIZONTE_SEMANAS }),
    custoCentavos: reais({ minimo: 0 }),
    escala: umDe(ESCALAS),
    natureza: umDe(NATUREZAS_DO_CUSTO),
    ...dias,
    bemEstar: inteiro({ minimo: LIMITES_DOS_EFEITOS.bemEstar.minimo, maximo: 0 }),
    texto: tamanho("risco"),
  }),
);

function validarRisco(valor, caminho) {
  if (valor === null) return [];
  const erros = camposDoRisco(valor, caminho);
  if (erros.length === 0 && valor.custoCentavos === 0 && valor.diasDeTrabalho === 0 && valor.bemEstar === 0) {
    erros.push(`${caminho}: precisa custar dinheiro, dia de trabalho ou bem-estar; sem custo, use null.`);
  }
  return erros;
}

function semanasDaSolucao(valor, caminho) {
  if (valor === ATE_RESOLVER) return [];
  return Number.isSafeInteger(valor) && valor >= 0 && valor <= HORIZONTE_SEMANAS
    ? []
    : [`${caminho}: precisa ser um inteiro de 0 a ${HORIZONTE_SEMANAS} ou "ate_resolver"; recebi ${descrever(valor)}.`];
}

const camposDaSolucao = comEscala(
  objeto({
    id: ID,
    ...custo,
    ...dias,
    energia: inteiro(LIMITES_DOS_EFEITOS.energia),
    bemEstar: inteiro({ minimo: LIMITES_DOS_EFEITOS.bemEstar.minimo, maximo: 0 }),
    semanas: semanasDaSolucao,
  }),
);

/** O peso da solução na janela: dinheiro, dias de trabalho e bem-estar somados nas semanas dela ("até resolver" conta a janela toda). */
export function pesoDaSolucao(solucao) {
  const semanas = solucao.semanas === ATE_RESOLVER ? HORIZONTE_SEMANAS : solucao.semanas;
  return { custoCentavos: solucao.custoCentavos * semanas, diasDeTrabalho: solucao.diasDeTrabalho * semanas, bemEstar: solucao.bemEstar * semanas };
}

/** A solução pesa pelo menos o mínimo da necessidade que fica pior, em dinheiro, dia de trabalho ou bem-estar? */
export function pesaOMinimo(solucao) {
  const peso = pesoDaSolucao(solucao);
  return (
    peso.custoCentavos >= PESO_MINIMO_DA_PIOR.custoCentavos ||
    peso.diasDeTrabalho >= PESO_MINIMO_DA_PIOR.diasDeTrabalho ||
    peso.bemEstar <= PESO_MINIMO_DA_PIOR.bemEstar
  );
}

/** A solução de uma necessidade: o que a família faz, quanto custa por semana e por quantas semanas. */
function validarSolucao(valor, caminho, fica, deixaQuebrado, solucoes) {
  const erros = camposDaSolucao(valor, caminho);
  if (erros.length > 0) return erros;
  if (!Object.hasOwn(solucoes, valor.id)) erros.push(`${caminho}.id: não há a solução ${JSON.stringify(valor.id)} em "solucoes" no arquivo.`);
  const muda = valor.custoCentavos !== 0 || valor.diasDeTrabalho > 0 || valor.energia < 0 || valor.bemEstar < 0;
  if (muda && valor.semanas === 0) erros.push(`${caminho}.semanas: a solução que custa algo dura pelo menos uma semana.`);
  if (!muda && valor.semanas !== 0) erros.push(`${caminho}.semanas: a solução sem custo não dura; use 0.`);
  if (fica === "pior" && (!pesaOMinimo(valor) || valor.id === SOLUCAO_DE_SEMPRE)) {
    erros.push(
      `${caminho}: a necessidade que fica pior diz a solução concreta e o custo dela, de pelo menos R$ 10,00, um dia de trabalho ou 2 de bem-estar na janela (só energia não basta).`,
    );
  }
  if (deixaQuebrado === true && muda && valor.semanas !== ATE_RESOLVER) erros.push(`${caminho}.semanas: o que fica quebrado vale até resolver; use "ate_resolver".`);
  return erros;
}

const camposDaNecessidade = objeto({ fica: umDe(COMO_FICA), texto: tamanho("necessidade"), solucao: () => [] });

function validarNecessidades(valor, caminho, afeta, deixaQuebrado, solucoes) {
  if (!ehObjetoSimples(valor)) return [`${caminho}: precisa ser um objeto (necessidade → como fica); recebi ${descrever(valor)}.`];
  const erros = [];
  for (const necessidade of afeta) {
    if (!Object.hasOwn(valor, necessidade)) erros.push(`${caminho}: não diz como fica a necessidade ${JSON.stringify(necessidade)}, que o evento afeta.`);
  }
  for (const [necessidade, como] of Object.entries(valor)) {
    const onde = `${caminho}.${necessidade}`;
    if (!afeta.includes(necessidade)) {
      erros.push(`${onde}: o evento não afeta ${JSON.stringify(necessidade)}; tire daqui ou ponha em "afeta".`);
      continue;
    }
    const doCampo = camposDaNecessidade(como, onde);
    erros.push(...doCampo);
    if (doCampo.length === 0) erros.push(...validarSolucao(como.solucao, `${onde}.solucao`, como.fica, deixaQuebrado, solucoes));
  }
  return erros;
}

const camposDaOpcao = objeto({
  id: ID,
  texto: tamanho("opcao"),
  agora: camposDoAgora,
  aoLongoDoTempo: () => [],
  risco: () => [],
  deixaQuebrado: (valor, caminho) => (typeof valor === "boolean" ? [] : [`${caminho}: precisa ser true ou false; recebi ${descrever(valor)}.`]),
  abreMeta: () => [],
  origem: () => [],
  necessidades: () => [],
});

const SEM_ORIGEM_DO_CUSTO = "o custo precisa de origem (fonte ou estimativa marcada).";

const custosDaOpcao = (opcao) => [
  opcao.agora.custoCentavos,
  opcao.aoLongoDoTempo?.custoCentavos ?? 0,
  opcao.risco?.custoCentavos ?? 0,
  ...Object.values(opcao.necessidades ?? {}).map((n) => n?.solucao?.custoCentavos ?? 0),
];
const diasDaOpcao = (opcao) => [
  opcao.agora.diasDeTrabalho,
  opcao.agora.horasExtras,
  opcao.risco?.diasDeTrabalho ?? 0,
  ...Object.values(opcao.necessidades ?? {}).map((n) => n?.solucao?.diasDeTrabalho ?? 0),
];

/** A opção tem algum custo em dinheiro ou dia de trabalho (hoje, no tempo, no risco ou numa solução)? */
const temCusto = (opcao) => custosDaOpcao(opcao).some((c) => c !== 0) || diasDaOpcao(opcao).some((d) => d > 0);

function validarOpcao(opcao, caminho, { afeta, tipo, metas, solucoes }) {
  const erros = camposDaOpcao(opcao, caminho);
  if (!ehObjetoSimples(opcao)) return erros;
  if (Object.hasOwn(opcao, "aoLongoDoTempo")) erros.push(...validarAoLongo(opcao.aoLongoDoTempo, `${caminho}.aoLongoDoTempo`, opcao.deixaQuebrado));
  if (Object.hasOwn(opcao, "risco")) erros.push(...validarRisco(opcao.risco, `${caminho}.risco`));
  if (Object.hasOwn(opcao, "necessidades")) {
    erros.push(...validarNecessidades(opcao.necessidades, `${caminho}.necessidades`, Array.isArray(afeta) ? afeta : [], opcao.deixaQuebrado, solucoes));
  }
  if (Object.hasOwn(opcao, "abreMeta") && opcao.abreMeta !== null && !Object.hasOwn(metas, opcao.abreMeta)) {
    erros.push(`${caminho}.abreMeta: precisa ser null ou uma das metas do arquivo (${Object.keys(metas).join(", ")}); recebi ${descrever(opcao.abreMeta)}.`);
  }
  if (tipo === "leve" && opcao.id === ID_DE_IGNORAR) erros.push(`${caminho}.id: "${ID_DE_IGNORAR}" é a opção implícita do evento leve (seIgnorado); use outro id.`);
  if (erros.length > 0 || !Object.hasOwn(opcao, "origem")) return erros;
  if (temCusto(opcao)) erros.push(...validarOrigem(opcao.origem, `${caminho}.origem`, SEM_ORIGEM_DO_CUSTO));
  else if (opcao.origem !== null) erros.push(...validarOrigem(opcao.origem, `${caminho}.origem`, SEM_ORIGEM_DO_CUSTO));
  return erros;
}

/** A opção de deixar passar: nenhum custo, nenhum efeito e cada necessidade como sempre. */
export const ehDeixarPassar = (opcao) =>
  opcao.agora.custoCentavos === 0 &&
  opcao.agora.diasDeTrabalho === 0 &&
  opcao.agora.horasExtras === 0 &&
  opcao.agora.saude === 0 &&
  opcao.agora.energia === 0 &&
  opcao.agora.bemEstar === 0 &&
  opcao.aoLongoDoTempo === null &&
  opcao.risco === null &&
  opcao.deixaQuebrado === false &&
  opcao.abreMeta === null &&
  Object.values(opcao.necessidades).every((n) => n.fica === "igual" && n.solucao.id === SOLUCAO_DE_SEMPRE);

function listaDeOpcoes(valor, caminho, contexto) {
  if (!Array.isArray(valor) || valor.length < 2 || valor.length > 3) {
    return [`${caminho}: precisa ter de 2 a 3 opções; recebi ${Array.isArray(valor) ? valor.length : descrever(valor)}.`];
  }
  const erros = [];
  const ids = new Map();
  valor.forEach((opcao, indice) => {
    const onde = caminhoDoProduto(caminho, indice, opcao);
    erros.push(...validarOpcao(opcao, onde, contexto));
    if (ids.has(opcao?.id)) erros.push(`${onde}.id: repete o id de opcoes[${ids.get(opcao.id)}].`);
    else if (typeof opcao?.id === "string") ids.set(opcao.id, indice);
  });
  return erros;
}

function listaDeNecessidades(valor, caminho) {
  if (!Array.isArray(valor)) return [`${caminho}: precisa ser uma lista de necessidades.`];
  if (valor.length === 0) return [`${caminho}: precisa ter pelo menos uma necessidade (${Object.keys(NECESSIDADES).join(", ")}).`];
  const erros = [];
  valor.forEach((necessidade, indice) => {
    const onde = `${caminho}[${indice}]`;
    erros.push(...umDe(NECESSIDADES)(necessidade, onde));
    if (valor.indexOf(necessidade) < indice) erros.push(`${onde}: repete a necessidade ${JSON.stringify(necessidade)}.`);
  });
  return erros;
}

function condicaoDoGatilho(valor, caminho) {
  const erros = objeto({ bem: ID, nivelMinimo: inteiro({ minimo: 0, maximo: 3 }), nivelMaximo: inteiro({ minimo: 0, maximo: 3 }) })(valor, caminho);
  if (erros.length === 0 && valor.nivelMaximo < valor.nivelMinimo) {
    erros.push(`${caminho}.nivelMaximo: precisa ser no mínimo o nivelMinimo (${valor.nivelMinimo}); recebi ${valor.nivelMaximo}.`);
  }
  return erros;
}
const camposDoGatilho = objeto({ bens: listaDe(condicaoDoGatilho, { maximo: 4, nomeDoItem: "condições" }), mesMinimo: inteiro({ minimo: 1, maximo: 120 }) });

function validarPesos(valor, caminho) {
  const erros = objeto(Object.fromEntries(DIFICULDADES_IDS.map((id) => [id, inteiro({ minimo: 0, maximo: PESO_MAXIMO })])))(valor, caminho);
  if (erros.length === 0 && DIFICULDADES_IDS.every((id) => valor[id] === 0)) erros.push(`${caminho}: pelo menos uma dificuldade precisa de peso acima de zero.`);
  return erros;
}

const camposDoIgnorado = objeto({
  texto: tamanho("opcao"),
  por: umDe(SEMANAS_DO_PERIODO),
  vezes: inteiro({ minimo: 1, maximo: HORIZONTE_SEMANAS }),
  saude: inteiro({ minimo: -5, maximo: 0 }),
  bemEstar: inteiro({ minimo: -5, maximo: 0 }),
  pioraPorSemanaPontosBase: inteiro({ minimo: 0, maximo: 2000 }),
  depois: umDe(DEPOIS_DE_IGNORAR),
  viraEvento: (valor, caminho) => (valor === null ? [] : ID(valor, caminho)),
  necessidades: () => [],
});

/**
 * O leve ignorado: a cada período, quanto tira de saúde e bem-estar (nunca é de
 * graça), quanto o conserto encarece por semana (composto), quantas vezes piora,
 * o que acontece depois (vira um urgente, fica quebrado ou passa) e como fica
 * cada necessidade enquanto espera, com a solução e o custo dela.
 */
function validarIgnorado(valor, caminho, { tipo, afeta, solucoes }) {
  if (tipo !== "leve") return valor === null ? [] : [`${caminho}: só o evento leve pode ser ignorado; precisa ser null.`];
  if (valor === null) return [`${caminho}: o evento leve precisa dizer o que acontece se for ignorado (quanto piora por semana e em que vira).`];
  const erros = camposDoIgnorado(valor, caminho);
  if (erros.length > 0) return erros;
  if (valor.saude === 0 && valor.bemEstar === 0) erros.push(`${caminho}: ignorar nunca é de graça; tire saúde ou bem-estar a cada período.`);
  const maximo = HORIZONTE_SEMANAS / SEMANAS_DO_PERIODO[valor.por];
  if (valor.vezes > maximo) erros.push(`${caminho}.vezes: cabe no máximo ${maximo} vezes em 6 meses; recebi ${valor.vezes}.`);
  if ((valor.depois === "vira_evento") !== (valor.viraEvento !== null)) erros.push(`${caminho}.viraEvento: diz o evento só quando "depois" é "vira_evento".`);
  erros.push(...validarNecessidades(valor.necessidades, `${caminho}.necessidades`, Array.isArray(afeta) ? afeta : [], valor.depois === "fica_quebrado", solucoes));
  return erros;
}

function validarPrazo(valor, caminho, tipo) {
  if (tipo !== "oportunidade") return valor === null ? [] : [`${caminho}: só a oportunidade expira; precisa ser null.`];
  return inteiro(PRAZO_DA_OPORTUNIDADE)(valor, caminho);
}

/** Lista sem repetição de ids de `opcoes`, com pelo menos um. */
function subconjuntoDe(opcoes, nome) {
  return (valor, caminho) => {
    if (!Array.isArray(valor) || valor.length === 0) return [`${caminho}: precisa ser uma lista com pelo menos um destes valores: ${Object.keys(opcoes).join(", ")}.`];
    const erros = valor.flatMap((item, i) => umDe(opcoes)(item, `${caminho}[${i}]`));
    valor.forEach((item, i) => {
      if (valor.indexOf(item) < i) erros.push(`${caminho}[${i}]: repete ${nome} ${JSON.stringify(item)}.`);
    });
    return erros;
  };
}

/** Lições por evento, no máximo: o mesmo par pode voltar com outras dificuldades e medidas. */
export const LICOES_POR_EVENTO = 8;

const camposDaLicao = objeto({
  dominante: ID,
  dominada: ID,
  licao: objeto({
    dificuldades: subconjuntoDe(DIFICULDADES, "a dificuldade"),
    medidas: subconjuntoDe(MEDIDAS_DA_DOMINANCIA, "a medida"),
    motivo: tamanho("motivo"),
  }),
});

/**
 * Pares de opções que são a própria lição do evento: `licao` diz em que
 * dificuldades e em que medidas o par sai da contagem da dominância, e o
 * motivo. Fora dali, o par conta. O mesmo par pode ter mais de uma lição, para
 * casar dificuldades com medidas, sem cobrir duas vezes a mesma combinação.
 */
function validarLicoes(valor, caminho, evento) {
  const erros = listaDe(camposDaLicao, { maximo: LICOES_POR_EVENTO, nomeDoItem: "lições" })(valor, caminho);
  if (erros.length > 0) return erros;
  const ids = new Set([...(Array.isArray(evento.opcoes) ? evento.opcoes.map((o) => o?.id) : []), ...(evento.tipo === "leve" ? [ID_DE_IGNORAR] : [])]);
  valor.forEach((par, i) => {
    for (const lado of ["dominante", "dominada"]) {
      if (!ids.has(par[lado])) erros.push(`${caminho}[${i}].${lado}: não há opção ${JSON.stringify(par[lado])} no evento.`);
    }
    if (par.dominante === par.dominada) erros.push(`${caminho}[${i}]: a lição compara duas opções diferentes.`);
    const cruza = (outro) =>
      outro.dominante === par.dominante &&
      outro.dominada === par.dominada &&
      outro.licao.dificuldades.some((d) => par.licao.dificuldades.includes(d)) &&
      outro.licao.medidas.some((m) => par.licao.medidas.includes(m));
    if (valor.findIndex(cruza) < i) erros.push(`${caminho}[${i}]: repete o par numa dificuldade e medida que outra lição já cobre.`);
  });
  return erros;
}

const camposDoEvento = objeto({
  id: ID,
  tipo: umDe(TIPOS_DE_EVENTO),
  tema: umDe(TEMAS_DOS_EVENTOS),
  titulo: tamanho("titulo"),
  texto: tamanho("texto"),
  gatilho: camposDoGatilho,
  pesos: validarPesos,
  afeta: listaDeNecessidades,
  urgencia: (valor, caminho) => (valor === null ? [] : umDe(URGENCIAS)(valor, caminho)),
  expiraEm: () => [],
  seIgnorado: () => [],
  licoes: () => [],
  opcoes: () => [],
});

/** O urgente diz por que pausa (saúde, quebra grave ou segurança), num tema em que o motivo vale; os outros não pausam. */
function validarUrgencia(evento, onde) {
  if (evento.tipo !== "urgente") return evento.urgencia === null ? [] : [`${onde}.urgencia: só o urgente pausa o jogo; precisa ser null.`];
  if (evento.urgencia === null) return [`${onde}.urgencia: o urgente diz por que pausa o jogo (${Object.keys(URGENCIAS).join(", ")}).`];
  const { temas } = URGENCIAS[evento.urgencia];
  return temas.includes(evento.tema)
    ? []
    : [`${onde}.urgencia: ${JSON.stringify(evento.urgencia)} só pausa o jogo nos temas ${temas.join(", ")}; o tema é ${JSON.stringify(evento.tema)}.`];
}

/** Lista de eventos: formato, ids, gatilho ligado aos bens e o leve ignorado ligado a um urgente. */
function listaDeEventos(valor, caminho, bens, metas, solucoes) {
  if (!Array.isArray(valor)) return [`${caminho}: precisa ser uma lista; recebi ${descrever(valor)}.`];
  const erros = [];
  const ids = new Map();
  const idsDosBens = new Set(Array.isArray(bens?.bens) ? bens.bens.map((b) => b.id) : []);
  valor.forEach((evento, indice) => {
    const onde = caminhoDoProduto(caminho, indice, evento);
    erros.push(...camposDoEvento(evento, onde));
    if (!ehObjetoSimples(evento)) return;
    const contexto = { tipo: evento.tipo, afeta: evento.afeta, metas, solucoes };
    const urgenciaConhecida = evento.urgencia === null || Object.hasOwn(URGENCIAS, evento.urgencia);
    if (Object.hasOwn(evento, "urgencia") && Object.hasOwn(TIPOS_DE_EVENTO, evento.tipo) && urgenciaConhecida) erros.push(...validarUrgencia(evento, onde));
    if (Object.hasOwn(evento, "seIgnorado")) erros.push(...validarIgnorado(evento.seIgnorado, `${onde}.seIgnorado`, contexto));
    if (Object.hasOwn(evento, "expiraEm")) erros.push(...validarPrazo(evento.expiraEm, `${onde}.expiraEm`, evento.tipo));
    if (Object.hasOwn(evento, "opcoes")) erros.push(...listaDeOpcoes(evento.opcoes, `${onde}.opcoes`, contexto));
    if (Object.hasOwn(evento, "licoes")) erros.push(...validarLicoes(evento.licoes, `${onde}.licoes`, evento));
    if (evento.tipo === "oportunidade" && Array.isArray(evento.opcoes) && erros.length === 0 && !evento.opcoes.some(ehDeixarPassar)) {
      erros.push(`${onde}.opcoes: a oportunidade sempre tem a opção de deixar passar, sem custo nem efeito e com cada necessidade como sempre.`);
    }
    if (ids.has(evento.id)) erros.push(`${onde}.id: repete o id de eventos[${ids.get(evento.id)}].`);
    else if (typeof evento.id === "string") ids.set(evento.id, indice);
    (Array.isArray(evento.gatilho?.bens) ? evento.gatilho.bens : []).forEach((condicao, i) => {
      if (typeof condicao?.bem === "string" && !idsDosBens.has(condicao.bem)) {
        erros.push(`${onde}.gatilho.bens[${i}].bem: não há bem com o id ${JSON.stringify(condicao.bem)} no catálogo dos bens.`);
      }
    });
  });
  valor.forEach((evento, indice) => {
    const alvo = evento?.seIgnorado?.viraEvento;
    if (typeof alvo !== "string") return;
    const onde = `${caminhoDoProduto(caminho, indice, evento)}.seIgnorado.viraEvento`;
    if (!ids.has(alvo)) erros.push(`${onde}: não há evento com o id ${JSON.stringify(alvo)}.`);
    else if (valor[ids.get(alvo)].tipo !== "urgente") erros.push(`${onde}: ${JSON.stringify(alvo)} precisa ser um evento urgente (o leve esquecido vira urgente).`);
  });
  return erros;
}

const camposDaMeta = objeto({
  nome: texto({ maximo: 60 }),
  chancePontosBase: inteiro({ minimo: 1, maximo: 10000 }),
  aumentoDaRendaPontosBase: inteiro({ minimo: 1, maximo: 10000 }),
  aPartirDoMes: inteiro({ minimo: 1, maximo: 120 }),
  etapaDoNucleo: inteiro({ minimo: 1, maximo: 20 }),
  origem: (valor, caminho) => validarOrigem(valor, caminho, "a meta precisa de origem (fonte ou estimativa marcada)."),
});

function validarMetas(valor, caminho) {
  if (!ehObjetoSimples(valor)) return [`${caminho}: precisa ser um objeto (id da meta → meta).`];
  return Object.entries(valor).flatMap(([id, meta]) => [...ID(id, `${caminho} (id)`), ...camposDaMeta(meta, `${caminho}.${id}`)]);
}

/** Os rótulos das soluções (id → rótulo para a tela), com a solução de sempre. */
function validarSolucoes(valor, caminho) {
  if (!ehObjetoSimples(valor)) return [`${caminho}: precisa ser um objeto (id da solução → rótulo).`];
  const erros = Object.entries(valor).flatMap(([id, rotulo]) => [...ID(id, `${caminho} (id)`), ...tamanho("solucao")(rotulo, `${caminho}.${id}`)]);
  if (!Object.hasOwn(valor, SOLUCAO_DE_SEMPRE)) erros.push(`${caminho}: precisa ter a solução de sempre, ${JSON.stringify(SOLUCAO_DE_SEMPRE)}.`);
  return erros;
}

const validarArquivo = objeto({ versao: igual(VERSAO_EVENTOS), metas: validarMetas, solucoes: validarSolucoes, eventos: () => [] });

/**
 * Valida o arquivo de eventos (`dados/eventos.json`) contra o catálogo dos bens
 * (o valor de `validarBens`). Devolve `{ ok: true, valor }`, com uma cópia
 * congelada, ou `{ ok: false, erros }`.
 */
export function validarEventos(dados, bens) {
  return criarValidacao("eventos", (valor, caminho) => {
    const erros = validarArquivo(valor, caminho);
    const metas = ehObjetoSimples(valor?.metas) ? valor.metas : {};
    const solucoes = ehObjetoSimples(valor?.solucoes) ? valor.solucoes : {};
    if (ehObjetoSimples(valor) && Object.hasOwn(valor, "eventos")) erros.push(...listaDeEventos(valor.eventos, `${caminho}.eventos`, bens, metas, solucoes));
    return erros;
  })(dados);
}

function conferirDificuldade(dificuldade) {
  if (!DIFICULDADES_IDS.includes(dificuldade)) {
    throw new RangeError(`A dificuldade ${descrever(dificuldade)} não existe; use ${DIFICULDADES_IDS.join(", ")}.`);
  }
}

/** Bens no nível 1 nas três dificuldades (decisão 003, E). */
const NA_CASA_DE_TODOS = ["casa", "terreno", "cerca", "portao", "portao_do_carro", "caminho", "janelas", "portas", "banheiro", "cozinha", "paredes_e_piso"];
const NIVEL_UM = (ids) => Object.fromEntries(ids.map((id) => [id, 1]));

/**
 * A casa inicial de cada dificuldade em níveis (`{ id: nível }`; o bem que
 * falta está no nível 0), pela decisão 003 (E): a normal com geladeira,
 * fogão, cama, mesa, sofá, TV e carro no nível 1; a tranquila com tudo da
 * normal e geladeira e fogão no nível 2; a apertada só com geladeira, fogão,
 * cama e mesa no nível 1. A casa, o terreno, a cerca, os portões, o caminho,
 * as janelas, as portas, o banheiro, a cozinha e as paredes e piso começam no
 * nível 1 nas três.
 */
export const CASA_INICIAL = Object.freeze({
  tranquila: Object.freeze({ ...NIVEL_UM(NA_CASA_DE_TODOS), ...NIVEL_UM(["cama", "mesa", "sofa", "tv", "carro"]), geladeira: 2, fogao: 2 }),
  normal: Object.freeze({ ...NIVEL_UM(NA_CASA_DE_TODOS), ...NIVEL_UM(["geladeira", "fogao", "cama", "mesa", "sofa", "tv", "carro"]) }),
  apertada: Object.freeze({ ...NIVEL_UM(NA_CASA_DE_TODOS), ...NIVEL_UM(["geladeira", "fogao", "cama", "mesa"]) }),
});

/** A casa inicial de uma dificuldade (uma cópia). Lança RangeError para a dificuldade que não existe. */
export function bensIniciais(dificuldade) {
  conferirDificuldade(dificuldade);
  return { ...CASA_INICIAL[dificuldade] };
}

/**
 * Eventos que podem sair num mês: peso acima de zero na dificuldade, mês a
 * partir do mínimo e cada bem do gatilho no nível pedido (`bens` é
 * `{ id: nível }`; bem que falta tem nível 0). O bem parado, quebrado sem
 * conserto (`parados`, como o carro deixado parado), conta como nível 0: o
 * carro parado não fura pneu, e a família dele anda de ônibus. `eventos` é a
 * lista validada.
 */
export function eventosPossiveis(eventos, { dificuldade, bens = {}, mes, parados = [] }) {
  conferirDificuldade(dificuldade);
  return eventos.filter(
    (evento) =>
      evento.pesos[dificuldade] > 0 &&
      mes >= evento.gatilho.mesMinimo &&
      evento.gatilho.bens.every(({ bem, nivelMinimo, nivelMaximo }) => {
        const nivel = parados.includes(bem) ? 0 : (bens[bem] ?? 0);
        return nivel >= nivelMinimo && nivel <= nivelMaximo;
      }),
  );
}

/**
 * Um evento possível sorteado pelo peso da dificuldade, com a semente (a mesma
 * semente dá o mesmo evento), ou null quando nenhum pode sair. A chance de
 * haver evento na semana é do núcleo (etapa 6). Semente que não é inteira lança
 * TypeError.
 */
export function sortearEvento(eventos, { dificuldade, bens, mes, semente, parados = [] }) {
  const aleatorio = criarAleatorio(semente);
  const possiveis = eventosPossiveis(eventos, { dificuldade, bens, mes, parados });
  if (possiveis.length === 0) return null;
  const total = possiveis.reduce((soma, e) => soma + e.pesos[dificuldade], 0);
  let sorteado = aleatorio.inteiro(1, total);
  for (const evento of possiveis) {
    sorteado -= evento.pesos[dificuldade];
    if (sorteado <= 0) return evento;
  }
  return possiveis.at(-1);
}
