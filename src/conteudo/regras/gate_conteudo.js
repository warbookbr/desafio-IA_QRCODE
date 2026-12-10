// Gate de conteúdo dos produtos, dos preços e dos textos educativos: formato,
// marca e dado pessoal; nos textos, também o tom (sem sermão).
// Importado só pelos testes (dentro do npm run gates:rapido), nunca pelo jogo:
// assim a lista de marcas reais não vai para a página publicada.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { procurarDadosPessoais } from "./dados_pessoais.js";
import { procurarMarcas } from "./marcas_barradas.js";
import { validarPrecos } from "./precos.js";
import { CAMPOS_DO_PRODUTO, caminhoDoProduto, validarProdutos } from "./produtos.js";
import { validarTextos } from "./textos.js";
import { procurarSermao } from "./tom.js";

/** Textos do arquivo de produtos para o gate: [caminho, texto, comPalavrasComuns]. */
function textosDosProdutos(dados) {
  const textos = [];
  if (typeof dados?.fonte === "string") textos.push(["produtos.fonte", dados.fonte, false]);
  if (Array.isArray(dados?.produtos)) {
    dados.produtos.forEach((produto, indice) => {
      const onde = caminhoDoProduto("produtos.produtos", indice, produto);
      for (const campo of Object.keys(CAMPOS_DO_PRODUTO)) {
        if (typeof produto?.[campo] === "string") textos.push([`${onde}.${campo}`, produto[campo], campo === "id" || campo === "nome"]);
      }
    });
  }
  return textos;
}

/**
 * Textos do arquivo de preços para o gate: a fonte, a embalagem e a descrição
 * da origem de cada preço. Todos passam também pelas marcas que são palavra
 * comum: a origem é copiada de nota fiscal, onde a marca vem junto do produto,
 * e não precisa de "veja" nem de personagem (revisão do PR #10, achado 2).
 */
function textosDosPrecos(dados) {
  const textos = [];
  if (typeof dados?.fonte === "string") textos.push(["precos.fonte", dados.fonte, true]);
  if (Array.isArray(dados?.precos)) {
    dados.precos.forEach((preco, indice) => {
      const onde = caminhoDoProduto("precos.precos", indice, preco);
      if (typeof preco?.embalagem === "string") textos.push([`${onde}.embalagem`, preco.embalagem, true]);
      if (typeof preco?.origem?.descricao === "string") textos.push([`${onde}.origem.descricao`, preco.origem.descricao, true]);
    });
  }
  return textos;
}

/** Marca e dado pessoal em cada texto. */
function procurarNosTextos(textos) {
  const problemas = [];
  for (const [caminho, valor, comPalavrasComuns] of textos) {
    for (const marca of procurarMarcas(valor, { incluirPalavrasComuns: comPalavrasComuns })) {
      problemas.push(`${caminho}: contém a marca ${JSON.stringify(marca)}; use um nome genérico.`);
    }
    for (const tipo of procurarDadosPessoais(valor)) {
      problemas.push(`${caminho}: parece conter ${tipo}; tire o dado pessoal.`);
    }
  }
  return problemas;
}

/**
 * Gate de conteúdo dos produtos: problemas de formato, marca (no id e no nome,
 * também as marcas que são palavra comum) e dado pessoal, em qualquer texto.
 * Devolve a lista de mensagens; vazia quando está tudo certo.
 */
export function verificarConteudo(dados) {
  const validacao = validarProdutos(dados);
  return [...(validacao.ok ? [] : validacao.erros), ...procurarNosTextos(textosDosProdutos(dados))];
}

// Data com dia ("15/11/2026", "7/10/26", "2026-10-15"): com o preço exato,
// aponta uma nota específica (revisão do PR #10, achado 9).
const DATA_EXATA = /(?<!\d)(?:\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}-\d{2}-\d{2})(?!\d)/;

function datasExatasNaOrigem(dados) {
  if (!Array.isArray(dados?.precos)) return [];
  return dados.precos.flatMap((preco, indice) =>
    typeof preco?.origem?.descricao === "string" && DATA_EXATA.test(preco.origem.descricao)
      ? [`${caminhoDoProduto("precos.precos", indice, preco)}.origem.descricao: tem data exata; use só mês e ano.`]
      : [],
  );
}

/**
 * Gate de conteúdo dos preços: formato e ligação com os produtos, marca (as
 * duas listas) e dado pessoal na fonte, na embalagem e na origem de cada
 * preço, e data exata na origem. Devolve a lista de mensagens; vazia quando
 * está tudo certo.
 */
export function verificarPrecos(dados, produtos) {
  const validacao = validarPrecos(dados, produtos);
  return [
    ...(validacao.ok ? [] : validacao.erros),
    ...procurarNosTextos(textosDosPrecos(dados)),
    ...datasExatasNaOrigem(dados),
  ];
}

/**
 * Textos do arquivo de textos educativos para o gate: título e órgão de cada
 * fonte, e o texto e o local de cada dica. Só a lista geral de marcas, como nas
 * frases educativas: as que são palavra comum ou nome de pessoa ("Veja",
 * "Beatriz") só são barradas no nome do produto e nos preços.
 */
function textosDasDicas(dados) {
  const textos = [];
  if (dados?.fontes !== null && typeof dados?.fontes === "object" && !Array.isArray(dados.fontes)) {
    for (const [id, fonte] of Object.entries(dados.fontes)) {
      for (const campo of ["titulo", "orgao"]) {
        if (typeof fonte?.[campo] === "string") textos.push([`textos.fontes.${id}.${campo}`, fonte[campo], false]);
      }
    }
  }
  if (Array.isArray(dados?.textos)) {
    dados.textos.forEach((item, indice) => {
      const onde = caminhoDoProduto("textos.textos", indice, item);
      if (typeof item?.texto === "string") textos.push([`${onde}.texto`, item.texto, false]);
      if (typeof item?.fonte?.local === "string") textos.push([`${onde}.fonte.local`, item.fonte.local, false]);
    });
  }
  return textos;
}

/** Palavras de sermão (e ponto de exclamação) no texto de cada dica. */
function sermaoNasDicas(dados) {
  if (!Array.isArray(dados?.textos)) return [];
  return dados.textos.flatMap((item, indice) =>
    typeof item?.texto === "string"
      ? procurarSermao(item.texto).map(
          (palavra) => `${caminhoDoProduto("textos.textos", indice, item)}.texto: tom de sermão (${JSON.stringify(palavra)}); diga o mesmo com calma, sem ordem nem culpa.`,
        )
      : [],
  );
}

/**
 * Gate de conteúdo dos textos educativos: formato, fonte, tamanho e algarismo
 * (pela validação), marca (lista geral) e dado pessoal no título e no órgão das
 * fontes e no texto e no local de cada dica, e tom de sermão no texto. Devolve a
 * lista de mensagens; vazia quando está tudo certo.
 */
export function verificarTextos(dados) {
  const validacao = validarTextos(dados);
  return [...(validacao.ok ? [] : validacao.erros), ...procurarNosTextos(textosDasDicas(dados)), ...sermaoNasDicas(dados)];
}
