// Gate de conteúdo dos produtos: formato, marca e dado pessoal. Importado só
// pelos testes (dentro do npm run gates:rapido), nunca pelo jogo: assim a lista
// de marcas reais não vai para a página publicada.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { procurarDadosPessoais } from "./dados_pessoais.js";
import { procurarMarcas } from "./marcas_barradas.js";
import { CAMPOS_DO_PRODUTO, caminhoDoProduto, validarProdutos } from "./produtos.js";

/** Textos do arquivo para o gate: [caminho, texto, éIdOuNome]. */
function textosDoArquivo(dados) {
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
 * Gate de conteúdo dos produtos: problemas de formato, marca (no id e no nome,
 * também as marcas que são palavra comum) e dado pessoal, em qualquer texto.
 * Devolve a lista de mensagens; vazia quando está tudo certo.
 */
export function verificarConteudo(dados) {
  const validacao = validarProdutos(dados);
  const problemas = validacao.ok ? [] : [...validacao.erros];
  for (const [caminho, valor, ehIdOuNome] of textosDoArquivo(dados)) {
    for (const marca of procurarMarcas(valor, { incluirPalavrasComuns: ehIdOuNome })) {
      problemas.push(`${caminho}: contém a marca ${JSON.stringify(marca)}; use um nome genérico.`);
    }
    for (const tipo of procurarDadosPessoais(valor)) {
      problemas.push(`${caminho}: parece conter ${tipo}; tire o dado pessoal.`);
    }
  }
  return problemas;
}
