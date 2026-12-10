// Preços de referência dos produtos (dezembro de 2026) e a validação deles.
// Cada preço é de uma unidade de venda do produto, em centavos inteiros,
// arredondado a R$ 0,10, com a origem do número (nota real, DIEESE ou
// estimativa). O gate de marca e dado pessoal fica em gate_conteudo.js.
// Mesmos validadores do contrato do núcleo; caminho do campo nas mensagens, por
// exemplo `precos.precos[3] ("banana").unidade: ...`.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { centavos, criarValidacao, igual, objeto, texto } from "../../nucleo/contrato/validacao.js";
import { UNIDADES, caminhoDoProduto } from "./produtos.js";

export const VERSAO_PRECOS = 1;

/** Mês dos preços (AAAA-MM). */
export const DATA_REFERENCIA = "2026-12";

/** Todo preço é múltiplo disto: arredondado a R$ 0,10. */
export const ARREDONDAMENTO_CENTAVOS = 10;

/**
 * De onde vem o preço (id → rótulo). Prioridade das fontes no plano da etapa 2;
 * `pesquisa` é preço médio publicado por um órgão público (revisão do PR #10,
 * achado 3), diferente da estimativa, que não tem fonte de preço.
 */
export const ORIGENS = Object.freeze({
  nota_real: "Nota fiscal real anonimizada",
  dieese: "Cesta básica DIEESE/Conab",
  pesquisa: "Pesquisa de preço pública (Procon-SP/DIEESE)",
  estimativa: "Estimativa",
});

/**
 * Arredonda um valor em centavos (pode ter fração, quando vem de preço por kg
 * ou de uma média) ao múltiplo de R$ 0,10 mais próximo; meio para cima.
 */
export function arredondarPreco(valorCentavos) {
  return Math.floor(valorCentavos / ARREDONDAMENTO_CENTAVOS + 0.5) * ARREDONDAMENTO_CENTAVOS;
}

const descrever = (valor) => (typeof valor === "string" ? `o texto ${JSON.stringify(valor)}` : String(valor));

/** Um dos ids de `opcoes`. */
function umDe(opcoes) {
  const validos = Object.keys(opcoes);
  return (valor, caminho) =>
    typeof valor === "string" && Object.hasOwn(opcoes, valor)
      ? []
      : [`${caminho}: precisa ser um destes valores: ${validos.join(", ")}; recebi ${descrever(valor)}.`];
}

const validarCentavos = centavos({ minimo: ARREDONDAMENTO_CENTAVOS });
function precoArredondado(valor, caminho) {
  const erros = validarCentavos(valor, caminho);
  if (erros.length > 0) return erros;
  return valor % ARREDONDAMENTO_CENTAVOS === 0
    ? []
    : [`${caminho}: precisa ser múltiplo de ${ARREDONDAMENTO_CENTAVOS} (arredondado a R$ 0,10); recebi ${valor}.`];
}

export const CAMPOS_DO_PRECO = Object.freeze({
  id: texto({ maximo: 40 }),
  precoCentavos: precoArredondado,
  unidade: umDe(UNIDADES),
  embalagem: texto({ maximo: 30 }),
  origem: objeto({ tipo: umDe(ORIGENS), descricao: texto({ maximo: 300 }) }),
});
const validarCamposDoPreco = objeto(CAMPOS_DO_PRECO);

/** Lista de preços: formato de cada um e ligação com os produtos (um preço por produto, mesma unidade). */
function listaDePrecos(produtos) {
  const produtoPorId = new Map(produtos.map((produto) => [produto.id, produto]));
  return (valor, caminho) => {
    if (!Array.isArray(valor)) return [`${caminho}: precisa ser uma lista; recebi ${valor === null ? "null" : "um objeto"}.`];
    const erros = [];
    const vistos = new Map();
    valor.forEach((preco, indice) => {
      const onde = caminhoDoProduto(caminho, indice, preco);
      const doPreco = validarCamposDoPreco(preco, onde);
      erros.push(...doPreco);
      if (doPreco.length > 0) {
        if (typeof preco?.id === "string") vistos.set(preco.id, vistos.get(preco.id) ?? indice);
        return;
      }
      if (vistos.has(preco.id)) {
        erros.push(`${onde}.id: repete o id de precos[${vistos.get(preco.id)}].`);
        return;
      }
      vistos.set(preco.id, indice);
      const produto = produtoPorId.get(preco.id);
      if (!produto) erros.push(`${onde}.id: não há produto com esse id.`);
      else if (produto.unidade !== preco.unidade) {
        erros.push(`${onde}.unidade: precisa ser a do produto, ${JSON.stringify(produto.unidade)}; recebi ${descrever(preco.unidade)}.`);
      }
    });
    for (const id of produtoPorId.keys()) {
      if (!vistos.has(id)) erros.push(`${caminho}: falta o preço do produto ${JSON.stringify(id)}.`);
    }
    return erros;
  };
}

/**
 * Valida o arquivo de preços (`dados/precos.json`) contra a lista de produtos
 * (já validada, de `dados/produtos.json`). Devolve `{ ok: true, valor }`, com
 * uma cópia congelada, ou `{ ok: false, erros }`.
 */
export function validarPrecos(dados, produtos) {
  if (!Array.isArray(produtos)) return { ok: false, erros: ["precos: a lista de produtos precisa ser uma lista."] };
  return criarValidacao(
    "precos",
    objeto({
      versao: igual(VERSAO_PRECOS),
      dataReferencia: igual(DATA_REFERENCIA),
      fonte: texto({ maximo: 300 }),
      precos: listaDePrecos(produtos),
    }),
  )(dados);
}
