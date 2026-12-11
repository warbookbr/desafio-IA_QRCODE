// Bens da casa em níveis e os preços deles (conteúdo, etapa 4): carro,
// equipamentos, eletrodomésticos, móveis, cômodos, pátio e obras, cada um com
// três níveis (1 simples e gasto, 2 bom, 3 o melhor sem luxo) e os serviços
// (consertos e o custo do carro por mês). O preço de um nível é o de subir até
// ele a partir do anterior. Todo preço é inteiro em centavos, em reais inteiros,
// com a origem: fonte (com o ano) ou estimativa marcada. Aqui ficam o formato,
// a validação (`dados/bens.json`) e a leitura dos preços; a origem do custo é a
// mesma dos eventos (eventos.js). O gate de marca e dado pessoal fica em
// gate_conteudo.js. Plano da etapa 4.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { centavos, criarValidacao, igual, inteiro, objeto, texto } from "../../nucleo/contrato/validacao.js";
import { valoresDoMesDaDificuldade } from "../../nucleo/regras/dificuldade.js";
import { VALORES_DO_MES } from "../../nucleo/regras/valores_do_mes.js";
import { caminhoDoProduto } from "./produtos.js";

export const VERSAO_BENS = 1;
/** Mês dos preços dos bens: o mesmo dos preços dos produtos. */
export const DATA_REFERENCIA_BENS = "2026-12";
export const NIVEIS = Object.freeze([1, 2, 3]);
/** Todo preço é em reais inteiros: múltiplo de 100 centavos. */
export const MULTIPLO_DO_PRECO = 100;

export const GRUPOS_DOS_BENS = Object.freeze({
  veiculo: "Veículo",
  equipamento: "Equipamento",
  eletrodomestico: "Eletrodoméstico",
  movel: "Móvel",
  comodo: "Cômodo",
  patio: "Pátio",
  obra: "Obra",
});

/** Grupos em que o nível novo é um item novo inteiro: o preço sobe de nível a nível. */
export const GRUPOS_TROCADOS_INTEIROS = Object.freeze(["equipamento", "eletrodomestico", "movel"]);

/** Como o preço é contado: o bem inteiro, cada unidade (janela, porta) ou cada metro (cerca). */
export const PRECO_POR = Object.freeze({ conjunto: "O conjunto", unidade: "Cada unidade", metro: "Cada metro" });

/** Como o nível chega: já vem com a casa, é comprado ou vem sozinho (a árvore, com o terreno). */
export const AQUISICOES = Object.freeze({ inicial: "Vem com a casa", compra: "Comprado", automatico: "Vem sozinho" });

/** Período de um serviço: cada vez ou por mês (o custo do carro). */
export const PERIODOS_DO_SERVICO = Object.freeze({ vez: "Cada vez", mes: "Por mês" });

/** Escala de um custo: o imprevisto a dificuldade pesa; o preço de tabela não muda. */
export const ESCALAS = Object.freeze({ imprevisto: "Imprevisto (a dificuldade pesa)", tabela: "Preço de tabela (não muda)" });

/**
 * A natureza de cada custo, que decide a escala (regra única, revisão do PR
 * #22): produto, peça e material comprados em loja, serviço agendado com preço
 * de tabela, transporte, documentos e o serviço que a família presta são
 * `tabela`; só a mão de obra chamada às pressas por causa do problema (com as
 * peças do próprio conserto) é `imprevisto`. Custo zero tem natureza `nenhum`.
 */
export const NATUREZAS_DO_CUSTO = Object.freeze({
  nenhum: Object.freeze({ nome: "Sem custo", escala: "tabela" }),
  produto: Object.freeze({ nome: "Produto de loja (comida, remédio, móvel, eletrodoméstico)", escala: "tabela" }),
  peca: Object.freeze({ nome: "Peça comprada (pneu, pastilha), com a montagem da loja", escala: "tabela" }),
  material: Object.freeze({ nome: "Material de loja (resistência, cano, remendo, tinta, lona)", escala: "tabela" }),
  servico_agendado: Object.freeze({ nome: "Serviço agendado com preço de tabela (revisão, lavanderia, empreitada planejada)", escala: "tabela" }),
  transporte: Object.freeze({ nome: "Transporte (passagem, aplicativo, combustível)", escala: "tabela" }),
  documentos: Object.freeze({ nome: "Impostos e documentos", escala: "tabela" }),
  servico_prestado: Object.freeze({ nome: "Serviço que a família presta, pelo preço do bairro", escala: "tabela" }),
  mao_de_obra_urgente: Object.freeze({ nome: "Mão de obra chamada às pressas por causa do problema", escala: "imprevisto" }),
});

/**
 * Confere a natureza e a escala de um custo já validado no formato: a escala é
 * a da natureza, e o custo zero (e só ele) tem natureza `nenhum`.
 */
export function errosDaEscala({ custoCentavos, escala, natureza }, caminho) {
  const erros = [];
  const daNatureza = NATUREZAS_DO_CUSTO[natureza].escala;
  if (daNatureza !== escala) erros.push(`${caminho}.escala: a escala vem da natureza do custo, e ${JSON.stringify(natureza)} é ${JSON.stringify(daNatureza)}; recebi ${JSON.stringify(escala)}.`);
  if ((custoCentavos === 0) !== (natureza === "nenhum")) {
    erros.push(`${caminho}.natureza: ${custoCentavos === 0 ? 'sem custo, a natureza é "nenhum"' : '"nenhum" só vale para custo zero'}.`);
  }
  return erros;
}

/** Origem de um custo: uma fonte com o ano ou uma estimativa marcada. */
export const ORIGENS_DO_CUSTO = Object.freeze({ fonte: "Fonte", estimativa: "Estimativa" });

const descrever = (valor) => (typeof valor === "string" ? `o texto ${JSON.stringify(valor)}` : String(valor));

/** Um dos ids de `opcoes` (exportado para eventos.js). */
export function umDe(opcoes) {
  const validos = Object.keys(opcoes);
  return (valor, caminho) =>
    typeof valor === "string" && Object.hasOwn(opcoes, valor)
      ? []
      : [`${caminho}: precisa ser um destes valores: ${validos.join(", ")}; recebi ${descrever(valor)}.`];
}

export const ehObjetoSimples = (valor) =>
  valor !== null && typeof valor === "object" && !Array.isArray(valor) && Object.getPrototypeOf(valor) === Object.prototype;

const FORMATO_ID = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
export const ID = texto({ maximo: 50, formato: FORMATO_ID, explicacaoDoFormato: "o formato minusculas_com_sublinhado" });
const NOME = texto({ maximo: 60 });

/** Dinheiro em reais inteiros (múltiplo de 100 centavos), com limites opcionais. */
export function reais(opcoes = {}) {
  const base = centavos(opcoes);
  return (valor, caminho) => {
    const erros = base(valor, caminho);
    if (erros.length > 0) return erros;
    return valor % MULTIPLO_DO_PRECO === 0
      ? []
      : [`${caminho}: precisa ser múltiplo de ${MULTIPLO_DO_PRECO} (um valor em reais inteiros); recebi ${valor}.`];
  };
}

const camposDaOrigem = objeto({ tipo: umDe(ORIGENS_DO_CUSTO), descricao: texto({ maximo: 500 }) });

/**
 * A origem de um custo: `{ tipo, descricao }`; a estimativa começa com
 * "Estimativa" e a fonte diz o ano. `null` vira erro com `mensagemSemOrigem`.
 */
export function validarOrigem(valor, caminho, mensagemSemOrigem) {
  if (valor === null) return [`${caminho}: ${mensagemSemOrigem}`];
  const erros = camposDaOrigem(valor, caminho);
  if (erros.length > 0) return erros;
  if (valor.tipo === "estimativa" && !/^Estimativa\b/u.test(valor.descricao)) {
    return [`${caminho}.descricao: a estimativa começa com "Estimativa", para quem lê saber que não é dado oficial.`];
  }
  if (valor.tipo === "fonte" && !/(?<!\d)(?:19|20)\d{2}(?!\d)/.test(valor.descricao)) {
    return [`${caminho}.descricao: a fonte diz o ano (quando o número foi publicado ou lido).`];
  }
  return [];
}

const SEM_ORIGEM_DO_PRECO = "o preço precisa de origem (fonte ou estimativa marcada).";

/** Requisito de um nível: outro bem (ou o próprio) a partir de um nível. */
const camposDoRequisito = objeto({ bem: ID, nivel: inteiro({ minimo: 1, maximo: 3 }) });

/** Lista simples, com o validador de cada item e um mínimo e máximo de itens. */
export function listaDe(validarItem, { minimo = 0, maximo = Infinity, nomeDoItem = "itens" } = {}) {
  return (valor, caminho) => {
    if (!Array.isArray(valor)) return [`${caminho}: precisa ser uma lista; recebi ${valor !== null && typeof valor === "object" ? "um objeto" : descrever(valor)}.`];
    if (valor.length < minimo || valor.length > maximo) {
      const faixa = minimo === maximo ? `exatamente ${minimo}` : `de ${minimo} a ${maximo}`;
      return [`${caminho}: precisa ter ${faixa} ${nomeDoItem}; recebi ${valor.length}.`];
    }
    return valor.flatMap((item, indice) => validarItem(item, `${caminho}[${indice}]`));
  };
}

const camposDoNivel = objeto({
  nivel: inteiro({ minimo: 1, maximo: 3 }),
  nome: NOME,
  aquisicao: umDe(AQUISICOES),
  precoCentavos: reais({ minimo: 0 }),
  requer: listaDe(camposDoRequisito, { maximo: 3, nomeDoItem: "requisitos" }),
  origem: () => [],
});

function validarNivel(valor, caminho, numero) {
  const erros = camposDoNivel(valor, caminho);
  if (erros.length > 0) return erros;
  if (valor.nivel !== numero) erros.push(`${caminho}.nivel: precisa ser ${numero} (os níveis vêm em ordem, 1, 2 e 3); recebi ${valor.nivel}.`);
  if (valor.aquisicao === "compra") {
    if (valor.precoCentavos === 0) erros.push(`${caminho}.precoCentavos: o nível comprado precisa de preço.`);
    erros.push(...validarOrigem(valor.origem, `${caminho}.origem`, SEM_ORIGEM_DO_PRECO));
  } else {
    if (valor.precoCentavos !== 0) erros.push(`${caminho}.precoCentavos: o nível ${valor.aquisicao === "inicial" ? "inicial" : "automático"} não tem preço; use 0.`);
    if (valor.origem !== null) erros.push(`${caminho}.origem: sem preço, a origem é null.`);
  }
  return erros;
}

const booleano = (valor, caminho) => (typeof valor === "boolean" ? [] : [`${caminho}: precisa ser true ou false; recebi ${descrever(valor)}.`]);

const camposDoServico = objeto({
  id: ID,
  nome: NOME,
  precoCentavos: reais({ minimo: 100 }),
  por: umDe(PERIODOS_DO_SERVICO),
  escala: umDe(ESCALAS),
  natureza: umDe(NATUREZAS_DO_CUSTO),
  fixoDoMes: booleano,
  origem: () => [],
});

function listaDeServicos(valor, caminho) {
  if (!Array.isArray(valor)) return [`${caminho}: precisa ser uma lista.`];
  const erros = [];
  const ids = new Map();
  valor.forEach((servico, indice) => {
    const onde = `${caminho}[${indice}]`;
    const doServico = camposDoServico(servico, onde);
    erros.push(...doServico);
    if (doServico.length > 0) return;
    erros.push(...validarOrigem(servico.origem, `${onde}.origem`, SEM_ORIGEM_DO_PRECO));
    erros.push(...errosDaEscala({ custoCentavos: servico.precoCentavos, escala: servico.escala, natureza: servico.natureza }, onde));
    if (servico.fixoDoMes && servico.por !== "mes") erros.push(`${onde}.fixoDoMes: só o custo por mês entra nas contas fixas.`);
    if (ids.has(servico.id)) erros.push(`${onde}.id: repete o id de servicos[${ids.get(servico.id)}].`);
    else ids.set(servico.id, indice);
  });
  return erros;
}

function listaDeNiveis(valor, caminho) {
  if (!Array.isArray(valor) || valor.length !== NIVEIS.length) {
    return [`${caminho}: precisa ter exatamente 3 níveis (1, 2 e 3); recebi ${Array.isArray(valor) ? valor.length : descrever(valor)}.`];
  }
  return valor.flatMap((nivel, indice) => validarNivel(nivel, `${caminho}[${indice}]`, NIVEIS[indice]));
}

/** Nomes das contas fixas do núcleo que um bem pode substituir (o carro, a de transporte). */
export const CONTAS_DO_NUCLEO = Object.freeze(VALORES_DO_MES.contas.map((conta) => conta.nome));

function conta(valor, caminho) {
  if (valor === null || CONTAS_DO_NUCLEO.includes(valor)) return [];
  return [`${caminho}: precisa ser null ou o nome de uma conta do núcleo (${CONTAS_DO_NUCLEO.join(", ")}); recebi ${descrever(valor)}.`];
}
const camposDoParado = objeto({ semServicos: listaDe(ID, { minimo: 1, maximo: 5, nomeDoItem: "serviços" }) });

const camposDoBem = objeto({
  id: ID,
  nome: NOME,
  grupo: umDe(GRUPOS_DOS_BENS),
  precoPor: umDe(PRECO_POR),
  niveis: listaDeNiveis,
  servicos: listaDeServicos,
  substitui: conta,
  parado: (valor, caminho) => (valor === null ? [] : camposDoParado(valor, caminho)),
});

/**
 * Quem tem o bem troca a conta que ele substitui pelos custos fixos do mês dele
 * (o carro: a passagem pelo combustível e os documentos; os dois nunca somam);
 * o bem parado não paga os serviços de `parado.semServicos` (o combustível).
 */
function errosDoUso(bem, onde) {
  const erros = [];
  const fixos = bem.servicos.filter((s) => s.fixoDoMes).map((s) => s.id);
  if (bem.substitui !== null && fixos.length === 0) erros.push(`${onde}.substitui: o bem que substitui uma conta precisa de um custo fixo do mês no lugar dela.`);
  (bem.parado?.semServicos ?? []).forEach((id, i) => {
    if (!fixos.includes(id)) erros.push(`${onde}.parado.semServicos[${i}]: ${JSON.stringify(id)} precisa ser um custo fixo do mês do próprio bem.`);
  });
  return erros;
}

/** Lista de bens: formato de cada um, id sem repetição e requisitos que existem. */
function listaDeBens(valor, caminho) {
  if (!Array.isArray(valor)) return [`${caminho}: precisa ser uma lista; recebi ${descrever(valor)}.`];
  const erros = [];
  const ids = new Map();
  const validos = [];
  valor.forEach((bem, indice) => {
    const onde = caminhoDoProduto(caminho, indice, bem);
    const doBem = camposDoBem(bem, onde);
    erros.push(...doBem);
    if (ids.has(bem?.id)) erros.push(`${onde}.id: repete o id de bens[${ids.get(bem.id)}].`);
    else if (typeof bem?.id === "string") ids.set(bem.id, indice);
    if (doBem.length === 0) {
      validos.push([bem, onde]);
      erros.push(...errosDoUso(bem, onde));
    }
  });
  for (const [bem, onde] of validos) {
    bem.niveis.forEach((nivel, i) =>
      nivel.requer.forEach((requisito, j) => {
        if (!ids.has(requisito.bem)) erros.push(`${onde}.niveis[${i}].requer[${j}].bem: não há bem com o id ${JSON.stringify(requisito.bem)}.`);
      }),
    );
  }
  return erros;
}

const validarArquivo = objeto({ versao: igual(VERSAO_BENS), dataReferencia: igual(DATA_REFERENCIA_BENS), bens: listaDeBens });

/**
 * Valida o arquivo dos bens (`dados/bens.json`). Devolve `{ ok: true, valor }`,
 * com uma cópia congelada, ou `{ ok: false, erros }`.
 */
export const validarBens = criarValidacao("bens", validarArquivo);

/** O bem pelo id; `bens` é o valor de `validarBens`. Lança RangeError para um id desconhecido. */
export function bemPeloId(bens, id) {
  const bem = bens.bens.find((b) => b.id === id);
  if (!bem) throw new RangeError(`Não há bem com o id ${descrever(id)}.`);
  return bem;
}

/** Preço em centavos para subir o bem até o nível (0 no inicial e no automático). Lança RangeError fora do catálogo. */
export function precoDoNivel(bens, id, nivel) {
  const bem = bemPeloId(bens, id);
  if (!NIVEIS.includes(nivel)) throw new RangeError(`O nível precisa ser 1, 2 ou 3; recebi ${descrever(nivel)}.`);
  return bem.niveis[nivel - 1].precoCentavos;
}

/** Um serviço do bem (conserto, revisão, custo do mês). Lança RangeError fora do catálogo. */
export function servicoDoBem(bens, id, servicoId) {
  const servico = bemPeloId(bens, id).servicos.find((s) => s.id === servicoId);
  if (!servico) throw new RangeError(`O bem ${JSON.stringify(id)} não tem o serviço ${descrever(servicoId)}.`);
  return servico;
}

/**
 * Renda e contas do mês de uma família da dificuldade com os bens da casa
 * (`{ id: nível }`; o nível 0 é não ter), no formato de VALORES_DO_MES: o bem
 * que a família tem e que substitui uma conta troca essa conta pelos custos
 * fixos do mês dele (com o carro, o combustível e os documentos no lugar da
 * passagem; os dois nunca somam). O bem em `parados` (quebrado sem conserto)
 * deixa de pagar os serviços de `parado.semServicos` e volta a pagar a conta
 * que substituía: o carro parado não gasta combustível, e a família paga a
 * passagem (e ainda os documentos). `catalogo` é o valor de `validarBens`.
 * Lança RangeError para a dificuldade que não existe.
 */
export function valoresDoMesDaFamilia(catalogo, { dificuldade, bens = {}, parados = [] }) {
  const base = valoresDoMesDaDificuldade(dificuldade);
  let contas = [...base.contas];
  for (const bem of catalogo.bens) {
    if (!(bens[bem.id] > 0) || bem.substitui === null) continue;
    const parado = parados.includes(bem.id);
    const semServicos = parado ? (bem.parado?.semServicos ?? []) : [];
    if (!parado) contas = contas.filter((c) => c.nome !== bem.substitui);
    for (const servico of bem.servicos.filter((s) => s.fixoDoMes && !semServicos.includes(s.id))) {
      contas.push(Object.freeze({ nome: servico.nome, valorCentavos: servico.precoCentavos, origem: servico.origem.descricao }));
    }
  }
  return Object.freeze({ renda: base.renda, contas: Object.freeze(contas) });
}

/**
 * Encaixes do mundo (src/mundo) que mostram os bens: os nomes que o mundo usa
 * para as peças e os materiais da casa trocados por nível. Alguns ainda não
 * têm peça na cena (TV, cozinha, banheiro, garagem, árvore, horta e ala).
 */
export const ENCAIXES_DO_MUNDO = Object.freeze([
  "geladeira",
  "fogao",
  "cama",
  "mesa",
  "sofa",
  "tv",
  "cozinha",
  "banheiro",
  "janela",
  "porta",
  "cerca",
  "portao",
  "portao-carro",
  "caminho",
  "garagem",
  "arvore",
  "horta",
  "ala",
  "casa",
  "parede-interna",
  "piso",
  "rodape",
  "carro",
]);

/** Marca do bem que não tem modelo no mundo (aparece só nos números e nos eventos). */
export const SEM_MODELO = "sem_modelo";

/**
 * O id de cada bem de `dados/bens.json` (a fonte única dos ids) e os encaixes
 * do mundo que o mostram, ou SEM_MODELO. O rodapé faz parte das paredes e piso.
 */
export const ENCAIXES_DOS_BENS = Object.freeze({
  carro: Object.freeze(["carro"]),
  cortador_de_grama: SEM_MODELO,
  maquina_de_lavar: SEM_MODELO,
  terreno: SEM_MODELO,
  garagem: Object.freeze(["garagem"]),
  arvore: Object.freeze(["arvore"]),
  horta: Object.freeze(["horta"]),
  ala_quarto_e_sala: Object.freeze(["ala"]),
  banheiro: Object.freeze(["banheiro"]),
  cozinha: Object.freeze(["cozinha"]),
  tv: Object.freeze(["tv"]),
  sofa: Object.freeze(["sofa"]),
  geladeira: Object.freeze(["geladeira"]),
  // A peça (micro-ondas.glb, âncora ancora-micro-ondas) é pendência dos Modelos 3D.
  micro_ondas: SEM_MODELO,
  fogao: Object.freeze(["fogao"]),
  cama: Object.freeze(["cama"]),
  mesa: Object.freeze(["mesa"]),
  janelas: Object.freeze(["janela"]),
  portas: Object.freeze(["porta"]),
  cerca: Object.freeze(["cerca"]),
  portao: Object.freeze(["portao"]),
  portao_do_carro: Object.freeze(["portao-carro"]),
  caminho: Object.freeze(["caminho"]),
  paredes_e_piso: Object.freeze(["parede-interna", "piso", "rodape"]),
  casa: Object.freeze(["casa"]),
});

/** Os encaixes do mundo de um bem (lista vazia para o bem sem modelo). Lança RangeError para um id desconhecido. */
export function encaixesDoBem(id) {
  if (!Object.hasOwn(ENCAIXES_DOS_BENS, id)) throw new RangeError(`Não há bem com o id ${descrever(id)} no mapa dos encaixes.`);
  const encaixes = ENCAIXES_DOS_BENS[id];
  return encaixes === SEM_MODELO ? [] : [...encaixes];
}
