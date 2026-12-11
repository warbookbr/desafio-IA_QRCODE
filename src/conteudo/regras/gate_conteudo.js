// Gate de conteúdo dos produtos, dos preços, dos textos educativos, dos bens e
// dos eventos: formato, marca e dado pessoal; nos textos e nos eventos, também
// o tom (sem sermão); nos eventos, a opção dominante (etapa 4).
// Importado só pelos testes (dentro do npm run gates:rapido), nunca pelo jogo:
// assim a lista de marcas reais não vai para a página publicada.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { procurarDadosPessoais } from "./dados_pessoais.js";
import { procurarMarcas } from "./marcas_barradas.js";
import { validarBens } from "./bens.js";
import { DIFICULDADES_IDS, validarEventos } from "./eventos.js";
import { dominanciasDoEvento } from "./resumo_dos_eventos.js";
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

/**
 * Textos do arquivo dos bens para o gate: o nome de cada bem, nível e serviço
 * (também contra as marcas que são palavra comum, como o nome do produto) e a
 * descrição de cada origem (lista geral).
 */
function textosDosBens(dados) {
  const textos = [];
  if (!Array.isArray(dados?.bens)) return textos;
  dados.bens.forEach((bem, indice) => {
    const onde = caminhoDoProduto("bens.bens", indice, bem);
    if (typeof bem?.nome === "string") textos.push([`${onde}.nome`, bem.nome, true]);
    for (const lista of ["niveis", "servicos"]) {
      (Array.isArray(bem?.[lista]) ? bem[lista] : []).forEach((item, i) => {
        if (typeof item?.nome === "string") textos.push([`${onde}.${lista}[${i}].nome`, item.nome, true]);
        if (typeof item?.origem?.descricao === "string") textos.push([`${onde}.${lista}[${i}].origem.descricao`, item.origem.descricao, false]);
      });
    }
  });
  return textos;
}

/**
 * Gate de conteúdo dos bens: formato, preço e origem (pela validação), marca e
 * dado pessoal nos nomes e nas origens. Devolve a lista de mensagens; vazia
 * quando está tudo certo.
 */
export function verificarBens(dados) {
  const validacao = validarBens(dados);
  return [...(validacao.ok ? [] : validacao.erros), ...procurarNosTextos(textosDosBens(dados))];
}

/**
 * Textos de um evento para o gate: [caminho, texto, éTextoDoJogador]. Os
 * textos que o jogador lê (título, texto, opção, necessidade, risco e o texto
 * da opção de ignorar) também passam pelo tom; a origem e o motivo da lição,
 * só por marca e dado pessoal.
 */
function textosDoEvento(evento, onde) {
  const textos = [];
  for (const campo of ["titulo", "texto"]) if (typeof evento?.[campo] === "string") textos.push([`${onde}.${campo}`, evento[campo], true]);
  (Array.isArray(evento?.opcoes) ? evento.opcoes : []).forEach((opcao, i) => {
    const daOpcao = caminhoDoProduto(`${onde}.opcoes`, i, opcao);
    if (typeof opcao?.texto === "string") textos.push([`${daOpcao}.texto`, opcao.texto, true]);
    if (typeof opcao?.risco?.texto === "string") textos.push([`${daOpcao}.risco.texto`, opcao.risco.texto, true]);
    if (typeof opcao?.origem?.descricao === "string") textos.push([`${daOpcao}.origem.descricao`, opcao.origem.descricao, false]);
    textos.push(...textosDasNecessidades(opcao?.necessidades, `${daOpcao}.necessidades`));
  });
  if (typeof evento?.seIgnorado?.texto === "string") textos.push([`${onde}.seIgnorado.texto`, evento.seIgnorado.texto, true]);
  textos.push(...textosDasNecessidades(evento?.seIgnorado?.necessidades, `${onde}.seIgnorado.necessidades`));
  (Array.isArray(evento?.licoes) ? evento.licoes : []).forEach((par, i) => {
    if (typeof par?.licao?.motivo === "string") textos.push([`${onde}.licoes[${i}].licao.motivo`, par.licao.motivo, false]);
  });
  return textos;
}

function textosDasNecessidades(necessidades, onde) {
  const lista = necessidades !== null && typeof necessidades === "object" ? necessidades : {};
  return Object.entries(lista).flatMap(([necessidade, como]) => (typeof como?.texto === "string" ? [[`${onde}.${necessidade}.texto`, como.texto, true]] : []));
}

/** Os rótulos das soluções (`solucoes`, id → rótulo), que vão para a tela: textos do jogador. */
function textosDasSolucoes(solucoes) {
  if (solucoes === null || typeof solucoes !== "object") return [];
  return Object.entries(solucoes).flatMap(([id, rotulo]) => (typeof rotulo === "string" ? [[`eventos.solucoes.${id}`, rotulo, true]] : []));
}

/** Dificuldades em que o gate exige zero opções dominantes pelo resumo: as três. */
export const DIFICULDADES_DO_GATE = DIFICULDADES_IDS;

const descreverLicao = (evento, { dominante, dominada }, dificuldade, medida) => `${evento}: ${dominante} > ${dominada} (${dificuldade}, ${medida})`;

/**
 * As lições aplicadas pelo resumo, para o gate imprimir: cada par dominante
 * que saiu da contagem por ser a lição do evento, com a dificuldade e a medida
 * (`"evento: dominante > dominada (dificuldade, resumo)"`). `eventos` é a lista
 * validada.
 */
export function licoesAplicadasNoResumo(eventos) {
  return DIFICULDADES_DO_GATE.flatMap((dificuldade) =>
    eventos.flatMap((evento) => dominanciasDoEvento(evento, eventos, { dificuldade }).licoes.map((par) => descreverLicao(evento.id, par, dificuldade, "resumo"))),
  );
}

/** Tom de sermão nos textos que o jogador lê. */
function procurarSermaoNosTextos(textos) {
  return textos.flatMap(([caminho, valor, doJogador]) =>
    doJogador ? procurarSermao(valor).map((palavra) => `${caminho}: tom de sermão (${JSON.stringify(palavra)}); diga o mesmo com calma, sem ordem nem culpa.`) : [],
  );
}

/**
 * Gate de conteúdo dos eventos: formato, opção que não diz como fica uma
 * necessidade afetada e custo sem origem (pela validação, contra o catálogo dos
 * bens validado), marca (lista geral) e dado pessoal em todo texto, tom de
 * sermão nos textos que o jogador lê (com os rótulos das soluções e o texto
 * da opção de ignorar) e opção dominante em cada dificuldade (melhor ou igual
 * em todos os eixos do resumo de 6 meses e estritamente melhor em um; no leve,
 * com a opção de ignorar; o par que é a lição do evento naquela dificuldade e
 * no resumo não conta). Devolve a lista de mensagens; vazia quando está tudo
 * certo.
 */
export function verificarEventos(dados, bens) {
  const validacao = validarEventos(dados, bens);
  const problemas = validacao.ok ? [] : [...validacao.erros];
  const eventos = Array.isArray(dados?.eventos) ? dados.eventos : [];
  eventos.forEach((evento, indice) => {
    const onde = caminhoDoProduto("eventos.eventos", indice, evento);
    const textos = textosDoEvento(evento, onde);
    problemas.push(...procurarNosTextos(textos.map(([caminho, valor]) => [caminho, valor, false])));
    problemas.push(...procurarSermaoNosTextos(textos));
  });
  const solucoes = textosDasSolucoes(dados?.solucoes);
  problemas.push(...procurarNosTextos(solucoes.map(([caminho, valor]) => [caminho, valor, false])), ...procurarSermaoNosTextos(solucoes));
  if (validacao.ok) {
    const validados = validacao.valor.eventos;
    validados.forEach((evento, indice) => {
      const onde = caminhoDoProduto("eventos.eventos", indice, evento);
      for (const dificuldade of DIFICULDADES_DO_GATE) {
        for (const { dominante, dominada, eixos } of dominanciasDoEvento(evento, validados, { dificuldade }).contam) {
          problemas.push(
            `${onde}.opcoes: a opção ${JSON.stringify(dominante)} domina ${JSON.stringify(dominada)} na dificuldade ${dificuldade} (melhor em ${eixos.join(", ")} e igual ou melhor no resto, em 6 meses); a que custa menos precisa cobrar em outra necessidade ou no tempo, ou o par é a lição do evento nesta dificuldade e no resumo (licoes, com o motivo).`,
          );
        }
      }
    });
  }
  return problemas;
}
