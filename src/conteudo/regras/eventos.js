// Catálogo de eventos (conteúdo, etapa 4): leves (podem esperar, mas pioram)
// e urgentes (o jogo pausa até a escolha), cada um com 2 ou 3 opções que dizem
// antes da escolha o custo de hoje, o custo ao longo do tempo, o risco, os
// efeitos em saúde, energia e bem-estar e como fica cada necessidade da família
// (docs/JOGO.md, "Regras das opções"). Aqui ficam o formato, a validação
// (`dados/eventos.json`, ligada ao catálogo dos bens), o resumo de uma opção em
// 6 meses, a dominância entre opções, os eventos possíveis num mês e o sorteio
// por semente, para o núcleo usar na etapa 6. O gate (marca, dado pessoal, tom
// e dominância) fica em gate_conteudo.js. Plano da etapa 4.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import { criarValidacao, igual, inteiro, objeto, texto } from "../../nucleo/contrato/validacao.js";
import { DIFICULDADES } from "../../nucleo/regras/valores_da_dificuldade.js";
import { VALORES_DO_BEM_ESTAR } from "../../nucleo/regras/valores_do_bem_estar.js";
import { ID, MULTIPLO_DO_PRECO, ehObjetoSimples, listaDe, reais, umDe, validarOrigem } from "./bens.js";
import { caminhoDoProduto } from "./produtos.js";

export const VERSAO_EVENTOS = 1;

export const TIPOS_DE_EVENTO = Object.freeze({ leve: "Pode esperar, mas piora", urgente: "Pausa o jogo até a escolha" });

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

/** Como fica uma necessidade com a opção, e quanto vale no eixo das necessidades. */
export const COMO_FICA = Object.freeze({ igual: 0, melhor: 1, pior: -1 });

/** Período do que se repete: semanas de cada um (o mês tem 4 semanas, docs/JOGO.md). */
export const SEMANAS_DO_PERIODO = Object.freeze({ semana: 1, mes: 4 });

/** Janela do resumo e da dominância: 6 meses, 24 semanas. */
export const HORIZONTE_MESES = 6;
export const HORIZONTE_SEMANAS = HORIZONTE_MESES * SEMANAS_DO_PERIODO.mes;

/** "Até resolver": o que se repete até o jogador resolver, contado na janela toda. */
export const ATE_RESOLVER = "ate_resolver";

export const LIMITES_DOS_EFEITOS = Object.freeze({
  saude: Object.freeze({ minimo: -10, maximo: 10 }),
  // A energia de um evento só sai: o núcleo só dá energia pela saúde e pela cama.
  energia: Object.freeze({ minimo: -20, maximo: 0 }),
  bemEstar: Object.freeze({ minimo: -10, maximo: 10 }),
});

/** Pesos de sorteio: um por dificuldade do núcleo, de 0 (não sai) a 10. */
export const PESO_MAXIMO = 10;
const DIFICULDADES_IDS = Object.keys(DIFICULDADES);

/**
 * Eixos da dominância, com o lado que é melhor: o custo na semana do evento,
 * o custo total esperado em 6 meses, a saúde, a energia e o bem-estar somados
 * e as necessidades (melhor +1, pior -1).
 */
export const EIXOS_DA_DOMINANCIA = Object.freeze([
  Object.freeze(["imediatoCentavos", "menor"]),
  Object.freeze(["totalCentavos", "menor"]),
  Object.freeze(["saude", "maior"]),
  Object.freeze(["energia", "maior"]),
  Object.freeze(["bemEstar", "maior"]),
  Object.freeze(["necessidades", "maior"]),
]);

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
export const TAMANHOS = Object.freeze({ titulo: [3, 40], texto: [20, 160], opcao: [3, 40], necessidade: [10, 100], risco: [10, 100] });
const tamanho = (nome) => textoCurto({ minimo: TAMANHOS[nome][0], maximo: TAMANHOS[nome][1] });

const efeitos = {
  custoCentavos: reais(),
  saude: inteiro(LIMITES_DOS_EFEITOS.saude),
  energia: inteiro(LIMITES_DOS_EFEITOS.energia),
  bemEstar: inteiro(LIMITES_DOS_EFEITOS.bemEstar),
};
const camposDoAgora = objeto(efeitos);

function vezes(valor, caminho) {
  if (valor === ATE_RESOLVER) return [];
  return Number.isSafeInteger(valor) && valor >= 1 ? [] : [`${caminho}: precisa ser um inteiro a partir de 1 ou "ate_resolver"; recebi ${descrever(valor)}.`];
}
const camposDoAoLongo = objeto({ ...efeitos, por: umDe(SEMANAS_DO_PERIODO), vezes });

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

const camposDoRisco = objeto({
  chancePontosBase: inteiro({ minimo: 1, maximo: 9999 }),
  emAteSemanas: inteiro({ minimo: 1, maximo: HORIZONTE_SEMANAS }),
  custoCentavos: reais({ minimo: 0 }),
  bemEstar: inteiro({ minimo: LIMITES_DOS_EFEITOS.bemEstar.minimo, maximo: 0 }),
  texto: tamanho("risco"),
});

function validarRisco(valor, caminho) {
  if (valor === null) return [];
  const erros = camposDoRisco(valor, caminho);
  if (erros.length === 0 && valor.custoCentavos === 0 && valor.bemEstar === 0) erros.push(`${caminho}: precisa custar dinheiro ou bem-estar; sem custo, use null.`);
  return erros;
}

const camposDaNecessidade = objeto({ fica: umDe(COMO_FICA), texto: tamanho("necessidade") });

function validarNecessidades(valor, caminho, afeta) {
  if (!ehObjetoSimples(valor)) return [`${caminho}: precisa ser um objeto (necessidade → como fica); recebi ${descrever(valor)}.`];
  const erros = [];
  for (const necessidade of afeta) {
    if (!Object.hasOwn(valor, necessidade)) erros.push(`${caminho}: não diz como fica a necessidade ${JSON.stringify(necessidade)}, que o evento afeta.`);
  }
  for (const [necessidade, como] of Object.entries(valor)) {
    if (!afeta.includes(necessidade)) erros.push(`${caminho}.${necessidade}: o evento não afeta ${JSON.stringify(necessidade)}; tire daqui ou ponha em "afeta".`);
    else erros.push(...camposDaNecessidade(como, `${caminho}.${necessidade}`));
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
  origem: () => [],
  necessidades: () => [],
});

const SEM_ORIGEM_DO_CUSTO = "o custo precisa de origem (fonte ou estimativa marcada).";

/** A opção tem algum custo em dinheiro (hoje, ao longo do tempo ou no risco)? */
const temCusto = (opcao) => opcao.agora.custoCentavos !== 0 || (opcao.aoLongoDoTempo?.custoCentavos ?? 0) !== 0 || (opcao.risco?.custoCentavos ?? 0) !== 0;

const caminhoDaOpcao = (caminho, indice, opcao) => caminhoDoProduto(caminho, indice, opcao);

function validarOpcao(opcao, caminho, afeta) {
  const erros = camposDaOpcao(opcao, caminho);
  if (!ehObjetoSimples(opcao)) return erros;
  if (Object.hasOwn(opcao, "aoLongoDoTempo")) erros.push(...validarAoLongo(opcao.aoLongoDoTempo, `${caminho}.aoLongoDoTempo`, opcao.deixaQuebrado));
  if (Object.hasOwn(opcao, "risco")) erros.push(...validarRisco(opcao.risco, `${caminho}.risco`));
  if (Object.hasOwn(opcao, "necessidades")) erros.push(...validarNecessidades(opcao.necessidades, `${caminho}.necessidades`, Array.isArray(afeta) ? afeta : []));
  if (erros.length > 0 || !Object.hasOwn(opcao, "origem")) return erros;
  if (temCusto(opcao)) erros.push(...validarOrigem(opcao.origem, `${caminho}.origem`, SEM_ORIGEM_DO_CUSTO));
  else if (opcao.origem !== null) erros.push(...validarOrigem(opcao.origem, `${caminho}.origem`, SEM_ORIGEM_DO_CUSTO));
  return erros;
}

function listaDeOpcoes(valor, caminho, afeta) {
  if (!Array.isArray(valor) || valor.length < 2 || valor.length > 3) {
    return [`${caminho}: precisa ter de 2 a 3 opções; recebi ${Array.isArray(valor) ? valor.length : descrever(valor)}.`];
  }
  const erros = [];
  const ids = new Map();
  valor.forEach((opcao, indice) => {
    const onde = caminhoDaOpcao(caminho, indice, opcao);
    erros.push(...validarOpcao(opcao, onde, afeta));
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

const camposDaPiora = objeto({
  aCadaSemanas: inteiro({ minimo: 1, maximo: 8 }),
  custoPontosBase: inteiro({ minimo: 0, maximo: 10000 }),
  saude: inteiro({ minimo: -5, maximo: 0 }),
  bemEstar: inteiro({ minimo: -5, maximo: 0 }),
  vezes: inteiro({ minimo: 1, maximo: 6 }),
  viraEvento: (valor, caminho) => (valor === null ? [] : ID(valor, caminho)),
});

function validarPiora(valor, caminho, tipo) {
  if (tipo === "urgente") return valor === null ? [] : [`${caminho}: o evento urgente não espera; precisa ser null.`];
  if (valor === null) return [`${caminho}: o evento leve precisa dizer quanto piora se esperar (aCadaSemanas, custo, saúde, bem-estar, vezes e em que vira).`];
  const erros = camposDaPiora(valor, caminho);
  if (erros.length === 0 && valor.custoPontosBase === 0 && valor.saude === 0 && valor.bemEstar === 0) {
    erros.push(`${caminho}: precisa piorar o custo, a saúde ou o bem-estar; senão, o evento não precisa ser lembrado.`);
  }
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
  piora: () => [],
  opcoes: () => [],
});

/** Lista de eventos: formato, ids, gatilho ligado aos bens e piora ligada a um urgente. */
function listaDeEventos(valor, caminho, bens) {
  if (!Array.isArray(valor)) return [`${caminho}: precisa ser uma lista; recebi ${descrever(valor)}.`];
  const erros = [];
  const ids = new Map();
  const idsDosBens = new Set(Array.isArray(bens?.bens) ? bens.bens.map((b) => b.id) : []);
  valor.forEach((evento, indice) => {
    const onde = caminhoDoProduto(caminho, indice, evento);
    erros.push(...camposDoEvento(evento, onde));
    if (!ehObjetoSimples(evento)) return;
    if (Object.hasOwn(evento, "piora")) erros.push(...validarPiora(evento.piora, `${onde}.piora`, evento.tipo));
    if (Object.hasOwn(evento, "opcoes")) erros.push(...listaDeOpcoes(evento.opcoes, `${onde}.opcoes`, evento.afeta));
    if (ids.has(evento.id)) erros.push(`${onde}.id: repete o id de eventos[${ids.get(evento.id)}].`);
    else if (typeof evento.id === "string") ids.set(evento.id, indice);
    (Array.isArray(evento.gatilho?.bens) ? evento.gatilho.bens : []).forEach((condicao, i) => {
      if (typeof condicao?.bem === "string" && !idsDosBens.has(condicao.bem)) {
        erros.push(`${onde}.gatilho.bens[${i}].bem: não há bem com o id ${JSON.stringify(condicao.bem)} no catálogo dos bens.`);
      }
    });
  });
  valor.forEach((evento, indice) => {
    const alvo = evento?.piora?.viraEvento;
    if (typeof alvo !== "string") return;
    const onde = `${caminhoDoProduto(caminho, indice, evento)}.piora.viraEvento`;
    if (!ids.has(alvo)) erros.push(`${onde}: não há evento com o id ${JSON.stringify(alvo)}.`);
    else if (valor[ids.get(alvo)].tipo !== "urgente") erros.push(`${onde}: ${JSON.stringify(alvo)} precisa ser um evento urgente (o leve esquecido vira urgente).`);
  });
  return erros;
}

const validarArquivo = objeto({ versao: igual(VERSAO_EVENTOS), eventos: () => [] });

/**
 * Valida o arquivo de eventos (`dados/eventos.json`) contra o catálogo dos bens
 * (o valor de `validarBens`). Devolve `{ ok: true, valor }`, com uma cópia
 * congelada, ou `{ ok: false, erros }`.
 */
export function validarEventos(dados, bens) {
  return criarValidacao("eventos", (valor, caminho) => {
    const erros = validarArquivo(valor, caminho);
    if (ehObjetoSimples(valor) && Object.hasOwn(valor, "eventos")) erros.push(...listaDeEventos(valor.eventos, `${caminho}.eventos`, bens));
    return erros;
  })(dados);
}

/** Quantas vezes o que se repete cabe na janela de 6 meses. */
export function vezesNaJanela(aoLongoDoTempo) {
  if (aoLongoDoTempo === null) return 0;
  const maximo = HORIZONTE_SEMANAS / SEMANAS_DO_PERIODO[aoLongoDoTempo.por];
  return aoLongoDoTempo.vezes === ATE_RESOLVER ? maximo : Math.min(aoLongoDoTempo.vezes, maximo);
}

/**
 * Resumo de uma opção validada nos 6 meses a partir da semana do evento, nos
 * eixos da dominância: `imediatoCentavos` (o que sai na semana do evento: o de
 * hoje e a primeira vez do que se repete), `totalCentavos` (tudo nos 6 meses,
 * com o risco pela chance), `saude`, `energia`, `bemEstar` (somados; o que fica
 * quebrado tira o bem-estar do núcleo no começo de cada mês seguinte) e
 * `necessidades` (melhor +1, pior -1). Custo negativo é ganho.
 */
export function resumoDaOpcao(opcao) {
  const longo = opcao.aoLongoDoTempo;
  const n = vezesNaJanela(longo);
  const chance = (opcao.risco?.chancePontosBase ?? 0) / 10000;
  const repetido = (campo) => (longo === null ? 0 : longo[campo] * n);
  const quebrado = opcao.deixaQuebrado ? VALORES_DO_BEM_ESTAR.quebrado.valor * (HORIZONTE_MESES - 1) : 0;
  return {
    imediatoCentavos: opcao.agora.custoCentavos + (longo?.custoCentavos ?? 0),
    totalCentavos: opcao.agora.custoCentavos + repetido("custoCentavos") + chance * (opcao.risco?.custoCentavos ?? 0),
    saude: opcao.agora.saude + repetido("saude"),
    energia: opcao.agora.energia + repetido("energia"),
    bemEstar: opcao.agora.bemEstar + repetido("bemEstar") + chance * (opcao.risco?.bemEstar ?? 0) + quebrado,
    necessidades: Object.values(opcao.necessidades).reduce((soma, { fica }) => soma + COMO_FICA[fica], 0),
  };
}

/**
 * Eixos em que `a` é estritamente melhor que `b`, ou null se `b` é melhor em
 * algum: `a` domina `b` quando a lista não é null nem vazia. `eixos` é uma
 * lista de [nome, "maior" ou "menor"] (o robô usa os seus).
 */
export function eixosEmQueVence(a, b, eixos = EIXOS_DA_DOMINANCIA) {
  const melhores = [];
  for (const [eixo, lado] of eixos) {
    const diferenca = lado === "maior" ? a[eixo] - b[eixo] : b[eixo] - a[eixo];
    if (diferenca < 0) return null;
    if (diferenca > 0) melhores.push(eixo);
  }
  return melhores;
}

/**
 * Pares dominantes entre resumos `{ id → resumo }`: `[{ dominante, dominada,
 * eixos }]`, na ordem das opções.
 */
export function dominanciasEntre(resumos, eixos = EIXOS_DA_DOMINANCIA) {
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

/** Opções dominantes de um evento validado, pelo resumo de 6 meses. */
export function dominancias(evento) {
  return dominanciasEntre(Object.fromEntries(evento.opcoes.map((o) => [o.id, resumoDaOpcao(o)])));
}

function conferirDificuldade(dificuldade) {
  if (!DIFICULDADES_IDS.includes(dificuldade)) {
    throw new RangeError(`A dificuldade ${descrever(dificuldade)} não existe; use ${DIFICULDADES_IDS.join(", ")}.`);
  }
}

/**
 * Eventos que podem sair num mês: peso acima de zero na dificuldade, mês a
 * partir do mínimo e cada bem do gatilho no nível pedido (`bens` é
 * `{ id: nível }`; bem que falta tem nível 0). `eventos` é a lista validada.
 */
export function eventosPossiveis(eventos, { dificuldade, bens = {}, mes }) {
  conferirDificuldade(dificuldade);
  return eventos.filter(
    (evento) =>
      evento.pesos[dificuldade] > 0 &&
      mes >= evento.gatilho.mesMinimo &&
      evento.gatilho.bens.every(({ bem, nivelMinimo, nivelMaximo }) => {
        const nivel = bens[bem] ?? 0;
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
export function sortearEvento(eventos, { dificuldade, bens, mes, semente }) {
  const aleatorio = criarAleatorio(semente);
  const possiveis = eventosPossiveis(eventos, { dificuldade, bens, mes });
  if (possiveis.length === 0) return null;
  const total = possiveis.reduce((soma, e) => soma + e.pesos[dificuldade], 0);
  let sorteado = aleatorio.inteiro(1, total);
  for (const evento of possiveis) {
    sorteado -= evento.pesos[dificuldade];
    if (sorteado <= 0) return evento;
  }
  return possiveis.at(-1);
}

/**
 * Custo com a intensidade da dificuldade (pontos-base: 12500 é 125%),
 * arredondado para cima ao real. Ganho (custo negativo) e zero não mudam: a
 * intensidade pesa nos custos (docs/JOGO.md).
 */
export function custoComIntensidade(custoCentavos, intensidadePontosBase) {
  if (custoCentavos <= 0) return custoCentavos;
  return Math.ceil((custoCentavos * intensidadePontosBase) / 10000 / MULTIPLO_DO_PRECO) * MULTIPLO_DO_PRECO;
}
