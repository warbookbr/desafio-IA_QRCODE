// Formato dos produtos do jogo e a validação deles. O gate de conteúdo (marca e
// dado pessoal) fica em gate_conteudo.js, para a lista de marcas não ir para o
// jogo publicado. Validação própria, sem biblioteca, com os mesmos validadores do
// contrato do núcleo: cada problema vira uma mensagem em português com o
// caminho do campo, por exemplo `produtos.produtos[3] ("banana").unidade: ...`.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { criarValidacao, igual, objeto, texto } from "../../nucleo/contrato/validacao.js";
import { normalizar } from "./normalizar.js";

export const VERSAO_PRODUTOS = 1;

/** Categorias de gasto, as mesmas do Monitor de NFC-e (id → rótulo). */
export const CATEGORIAS = Object.freeze({
  alimentacao_basica: "Alimentação Básica",
  carnes_proteinas: "Carnes e Proteínas",
  hortifruti: "Hortifruti",
  laticinios_padaria: "Laticínios e Padaria",
  bebidas: "Bebidas",
  lanches_doces: "Lanches e Doces",
  limpeza_higiene: "Limpeza e Higiene",
  utilidades_outros: "Utilidades e Outros",
});

/** Grupos da escala NOVA, com o rótulo do Monitor; "nao_alimento" fica fora da escala. */
export const GRUPOS_NOVA = Object.freeze({
  in_natura: "In natura / Minimamente processado",
  ingrediente_culinario: "Ingrediente culinário processado",
  processado: "Alimento processado",
  ultraprocessado: "Alimento ultraprocessado",
  nao_alimento: "Não aplicável (Não alimento)",
});

/** Como o produto é vendido (id → texto para a tela). */
export const UNIDADES = Object.freeze({
  kg: "kg",
  unidade: "unidade",
  duzia: "dúzia",
  pacote: "pacote",
  bandeja: "bandeja",
  caixa: "caixa",
  lata: "lata",
  pote: "pote",
  garrafa: "garrafa",
  litro: "litro",
});

const CATEGORIAS_NAO_ALIMENTO = new Set(["limpeza_higiene", "utilidades_outros"]);

const descrever = (valor) => (typeof valor === "string" ? `o texto ${JSON.stringify(valor)}` : String(valor));

/** Um dos ids de `opcoes`. */
function umDe(opcoes) {
  const validos = Object.keys(opcoes);
  return (valor, caminho) =>
    typeof valor === "string" && Object.hasOwn(opcoes, valor)
      ? []
      : [`${caminho}: precisa ser um destes valores: ${validos.join(", ")}; recebi ${descrever(valor)}.`];
}

export const CAMPOS_DO_PRODUTO = Object.freeze({
  id: texto({ maximo: 40, formato: /^[a-z0-9]+(?:_[a-z0-9]+)*$/, explicacaoDoFormato: "o formato minusculas_com_sublinhado" }),
  nome: texto({
    maximo: 40,
    formato: /^\p{L}[\p{L} -]*\p{L}$/u,
    explicacaoDoFormato: "de 2 a 40 caracteres, só letras, espaço e hífen (sem número, sinal, marca nem tamanho)",
  }),
  categoria: umDe(CATEGORIAS),
  grupoNova: umDe(GRUPOS_NOVA),
  unidade: umDe(UNIDADES),
});
const validarCamposDoProduto = objeto(CAMPOS_DO_PRODUTO);

/** Caminho de um produto na mensagem: posição e, se houver, o id. */
export const caminhoDoProduto = (caminho, indice, produto) =>
  typeof produto?.id === "string" ? `${caminho}[${indice}] (${JSON.stringify(produto.id)})` : `${caminho}[${indice}]`;

function coerencia(produto, caminho) {
  const { categoria, grupoNova } = produto;
  if (!Object.hasOwn(CATEGORIAS, categoria) || !Object.hasOwn(GRUPOS_NOVA, grupoNova)) return [];
  if (grupoNova === "nao_alimento" && !CATEGORIAS_NAO_ALIMENTO.has(categoria)) {
    return [`${caminho}.grupoNova: "nao_alimento" só vale para limpeza_higiene ou utilidades_outros; a categoria é ${categoria}.`];
  }
  if (grupoNova !== "nao_alimento" && CATEGORIAS_NAO_ALIMENTO.has(categoria)) {
    return [`${caminho}.grupoNova: ${categoria} só aceita "nao_alimento"; recebi ${descrever(grupoNova)}.`];
  }
  return [];
}

/** Lista de produtos: formato de cada um, coerência e id e nome sem repetição. */
function listaDeProdutos(valor, caminho) {
  if (!Array.isArray(valor)) return [`${caminho}: precisa ser uma lista; recebi ${valor === null ? "null" : "um objeto"}.`];
  const erros = [];
  const ids = new Map();
  const nomes = new Map();
  valor.forEach((produto, indice) => {
    const onde = caminhoDoProduto(caminho, indice, produto);
    const doProduto = validarCamposDoProduto(produto, onde);
    erros.push(...doProduto);
    if (doProduto.length > 0) return;
    erros.push(...coerencia(produto, onde));
    if (ids.has(produto.id)) erros.push(`${onde}.id: repete o id de produtos[${ids.get(produto.id)}].`);
    else ids.set(produto.id, indice);
    const nome = normalizar(produto.nome);
    if (nomes.has(nome)) erros.push(`${onde}.nome: repete o nome de produtos[${nomes.get(nome)}].`);
    else nomes.set(nome, indice);
  });
  return erros;
}

/**
 * Valida o arquivo de produtos (`dados/produtos.json`). Devolve
 * `{ ok: true, valor }`, com uma cópia congelada, ou `{ ok: false, erros }`.
 */
export const validarProdutos = criarValidacao(
  "produtos",
  objeto({ versao: igual(VERSAO_PRODUTOS), fonte: texto({ maximo: 300 }), produtos: listaDeProdutos }),
);
