// Cesta de compras de referência: lista de produtos e quantidades (na unidade
// de venda de cada um) e o resumo do custo dela com os preços de referência.
// Soma em centavos inteiros: os preços já vêm arredondados.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { criarValidacao, igual, inteiro, objeto, texto } from "../../nucleo/contrato/validacao.js";
import { caminhoDoProduto } from "./produtos.js";

export const VERSAO_CESTA = 1;

/** Família do núcleo: dois adultos e uma criança (plano da etapa 2 do núcleo). */
export const PESSOAS_DA_FAMILIA = 3;
export const DIAS_DO_MES = 30;

/**
 * Piso de frutas e legumes: 400 g por pessoa por dia, sem contar batata,
 * batata-doce, mandioca e outras raízes ricas em amido (Organização Mundial da
 * Saúde, "Healthy diet", fact sheet 394, e relatório técnico 916 OMS/FAO, 2003).
 */
export const FRUTAS_E_LEGUMES_GRAMAS_POR_PESSOA_DIA = 400;
export const RAIZES_FORA_DE_FRUTAS_E_LEGUMES = Object.freeze(["batata", "batata_doce"]);

/** Categorias que o prato do dia a dia pede. */
export const CATEGORIAS_DO_PRATO = Object.freeze(["hortifruti", "carnes_proteinas", "alimentacao_basica", "laticinios_padaria"]);

/**
 * Limites de uma cesta de comida equilibrada para o mês do núcleo (revisão do
 * PR #10, achado 4). Partes do custo de 0 a 1.
 */
export const LIMITES_DA_CESTA = Object.freeze({
  minimoDasComprasPlanejadas: 0.95,
  maximoDasComprasPlanejadas: 1.05,
  /** A cesta precisa caber na sobra do mês mesmo com os preços 10% mais altos. */
  altaDePrecosQueCabeNaSobra: 0.1,
  minimoItensDistintos: 25,
  minimoGruposNova: 3,
  maximoCarnesEProteinas: 0.4,
  minimoInNaturaEIngredientes: 0.7,
  maximoUltraprocessados: 0.1,
});

const validarCamposDoItem = objeto({ id: texto({ maximo: 40 }), quantidade: inteiro({ minimo: 1, maximo: 100 }) });

function itensDaCesta(produtos) {
  const ids = new Set(produtos.map((produto) => produto.id));
  return (valor, caminho) => {
    if (!Array.isArray(valor)) return [`${caminho}: precisa ser uma lista; recebi ${valor === null ? "null" : "um objeto"}.`];
    const erros = [];
    const vistos = new Map();
    valor.forEach((item, indice) => {
      const onde = caminhoDoProduto(caminho, indice, item);
      const doItem = validarCamposDoItem(item, onde);
      erros.push(...doItem);
      if (doItem.length > 0) return;
      if (vistos.has(item.id)) erros.push(`${onde}.id: repete o id de itens[${vistos.get(item.id)}].`);
      else vistos.set(item.id, indice);
      if (!ids.has(item.id)) erros.push(`${onde}.id: não há produto com esse id.`);
    });
    return erros;
  };
}

/**
 * Valida uma cesta (`dados/cesta_referencia.json`) contra a lista de produtos.
 * Devolve `{ ok: true, valor }`, com uma cópia congelada, ou `{ ok: false, erros }`.
 */
export function validarCesta(dados, produtos) {
  if (!Array.isArray(produtos)) return { ok: false, erros: ["cesta: a lista de produtos precisa ser uma lista."] };
  return criarValidacao(
    "cesta",
    objeto({ versao: igual(VERSAO_CESTA), descricao: texto({ maximo: 300 }), itens: itensDaCesta(produtos) }),
  )(dados);
}

function somar(totais, chave, valor) {
  totais[chave] = (totais[chave] ?? 0) + valor;
}

/**
 * Custo de uma lista de itens `{ id, quantidade }` com os preços de referência,
 * em centavos: o total e a divisão por grupo NOVA, por categoria e por origem
 * do preço. Lança `RangeError` se faltar o preço ou o produto de um item.
 */
export function resumoDaCesta(itens, precos, produtos) {
  const precoPorId = new Map(precos.map((preco) => [preco.id, preco]));
  const produtoPorId = new Map(produtos.map((produto) => [produto.id, produto]));
  const resumo = { totalCentavos: 0, porGrupoNova: {}, porCategoria: {}, porOrigem: {} };
  for (const { id, quantidade } of itens) {
    const preco = precoPorId.get(id);
    const produto = produtoPorId.get(id);
    if (!preco || !produto) throw new RangeError(`Sem preço ou sem produto para o item ${JSON.stringify(id)}.`);
    const valor = preco.precoCentavos * quantidade;
    resumo.totalCentavos += valor;
    somar(resumo.porGrupoNova, produto.grupoNova, valor);
    somar(resumo.porCategoria, produto.categoria, valor);
    somar(resumo.porOrigem, preco.origem.tipo, valor);
  }
  for (const divisao of [resumo.porGrupoNova, resumo.porCategoria, resumo.porOrigem]) Object.freeze(divisao);
  return Object.freeze(resumo);
}

const emReais = (centavos) => `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;
const porcento = (parte) => `${Math.round(parte * 100)}%`;

/**
 * Quilos de frutas e legumes de uma lista de itens: os de hortifrúti vendidos
 * por kg, sem as raízes ricas em amido (que a OMS não conta).
 */
export function quilosDeFrutasELegumes(itens, produtos) {
  const produtoPorId = new Map(produtos.map((produto) => [produto.id, produto]));
  return itens.reduce((quilos, { id, quantidade }) => {
    const produto = produtoPorId.get(id);
    const conta = produto?.categoria === "hortifruti" && produto.unidade === "kg" && !RAIZES_FORA_DE_FRUTAS_E_LEGUMES.includes(id);
    return conta ? quilos + quantidade : quilos;
  }, 0);
}

/**
 * Confere se uma cesta de comida é equilibrada para o mês do núcleo: custo
 * perto das compras planejadas e dentro da sobra mesmo com alta de preços, só
 * alimentos, categorias do prato, itens e grupos NOVA suficientes, piso de
 * frutas e legumes da OMS e tetos de carnes e de ultraprocessados no custo.
 * Devolve a lista de problemas, em português; vazia quando está tudo certo.
 */
export function avaliarCesta(itens, precos, produtos, { comprasPlanejadasCentavos, sobraCentavos }) {
  const limites = LIMITES_DA_CESTA;
  const resumo = resumoDaCesta(itens, precos, produtos);
  const total = resumo.totalCentavos;
  const parte = (centavos = 0) => (total === 0 ? 0 : centavos / total);
  const problemas = [];

  if (total < comprasPlanejadasCentavos * limites.minimoDasComprasPlanejadas) {
    problemas.push(`custo de ${emReais(total)} abaixo de 95% das compras planejadas (${emReais(comprasPlanejadasCentavos)}).`);
  }
  if (total > comprasPlanejadasCentavos * limites.maximoDasComprasPlanejadas) {
    problemas.push(`custo de ${emReais(total)} acima de 105% das compras planejadas (${emReais(comprasPlanejadasCentavos)}).`);
  }
  if (total * (1 + limites.altaDePrecosQueCabeNaSobra) > sobraCentavos) {
    problemas.push(
      `não cabe na sobra do mês com 10% de alta: ${emReais(total)} mais 10% passa de ${emReais(sobraCentavos)}.`,
    );
  }
  if ((resumo.porGrupoNova.nao_alimento ?? 0) > 0) problemas.push("tem não alimento; a cesta de comida leva só alimentos.");
  const faltam = CATEGORIAS_DO_PRATO.filter((categoria) => !(resumo.porCategoria[categoria] > 0));
  if (faltam.length > 0) problemas.push(`faltam categorias do prato: ${faltam.join(", ")}.`);
  const distintos = new Set(itens.map((item) => item.id)).size;
  if (distintos < limites.minimoItensDistintos) {
    problemas.push(`tem ${distintos} itens distintos; o mínimo é ${limites.minimoItensDistintos}.`);
  }
  const grupos = Object.keys(resumo.porGrupoNova).filter((grupo) => grupo !== "nao_alimento").length;
  if (grupos < limites.minimoGruposNova) problemas.push(`tem ${grupos} grupos NOVA; o mínimo é ${limites.minimoGruposNova}.`);
  const piso = (FRUTAS_E_LEGUMES_GRAMAS_POR_PESSOA_DIA * PESSOAS_DA_FAMILIA * DIAS_DO_MES) / 1000;
  const quilos = quilosDeFrutasELegumes(itens, produtos);
  if (quilos < piso) {
    problemas.push(`tem ${quilos} kg de frutas e legumes; o mínimo é ${piso} kg (400 g por pessoa por dia, OMS).`);
  }
  const carnes = parte(resumo.porCategoria.carnes_proteinas);
  if (carnes > limites.maximoCarnesEProteinas) {
    problemas.push(`carnes e proteínas são ${porcento(carnes)} do custo; o máximo é ${porcento(limites.maximoCarnesEProteinas)}.`);
  }
  const base = parte(resumo.porGrupoNova.in_natura) + parte(resumo.porGrupoNova.ingrediente_culinario);
  if (base < limites.minimoInNaturaEIngredientes) {
    problemas.push(
      `in natura e ingredientes culinários são ${porcento(base)} do custo; o mínimo é ${porcento(limites.minimoInNaturaEIngredientes)}.`,
    );
  }
  const ultra = parte(resumo.porGrupoNova.ultraprocessado);
  if (ultra > limites.maximoUltraprocessados) {
    problemas.push(`ultraprocessados são ${porcento(ultra)} do custo; o máximo é ${porcento(limites.maximoUltraprocessados)}.`);
  }
  return Object.freeze(problemas);
}
