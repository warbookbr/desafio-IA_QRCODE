// Textos educativos do jogo: dicas curtas, de uma ou duas frases, cada uma
// paráfrase de uma fonte oficial (Guia Alimentar para a População Brasileira e
// materiais de educação financeira do Banco Central), com o lugar na fonte.
// Aqui ficam os assuntos, os mapas do que o jogo usa para o assunto, a validação
// do arquivo (`dados/textos.json`) e a escolha de um texto por assunto com
// semente. O gate de marca, dado pessoal e tom fica em gate_conteudo.js.
// Mesmos validadores do contrato do núcleo; caminho do campo nas mensagens, por
// exemplo `textos.textos[3] ("promocao_leve_mais").texto: ...`.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import { criarValidacao, igual, inteiro, objeto, texto } from "../../nucleo/contrato/validacao.js";
import { caminhoDoProduto } from "./produtos.js";

export const VERSAO_TEXTOS = 1;

/** Mesmo limite das explicações do minijogo de compras (TAMANHO_MAXIMO_EXPLICACAO). */
export const TAMANHO_MAXIMO_TEXTO = 160;
export const TAMANHO_MINIMO_TEXTO = 30;
export const MAXIMO_DE_FRASES = 2;

/** Com um texto só, a semente não muda nada: cada assunto tem pelo menos dois. */
export const MINIMO_POR_ASSUNTO = 2;

/** Ano mais recente aceito numa fonte: o dos preços de referência (dezembro de 2026). */
export const ANO_MAXIMO_DA_FONTE = 2026;
/** A Constituição de 1988 é o marco mais antigo que um texto do jogo cita. */
export const ANO_MINIMO_DA_FONTE = 1988;

export const TEMAS = Object.freeze({ alimentacao: "Alimentação", financas: "Finanças" });

/** Assuntos dos textos (id → tema e rótulo). Onde o jogo usa cada um: plano da etapa 3. */
export const ASSUNTOS = Object.freeze({
  in_natura: Object.freeze({ tema: "alimentacao", rotulo: "In natura ou minimamente processado" }),
  ingrediente_culinario: Object.freeze({ tema: "alimentacao", rotulo: "Ingredientes culinários" }),
  processado: Object.freeze({ tema: "alimentacao", rotulo: "Alimentos processados" }),
  ultraprocessado: Object.freeze({ tema: "alimentacao", rotulo: "Ultraprocessados" }),
  agua: Object.freeze({ tema: "alimentacao", rotulo: "Água e bebidas" }),
  comer_em_companhia: Object.freeze({ tema: "alimentacao", rotulo: "Comer com calma e em companhia" }),
  cozinhar: Object.freeze({ tema: "alimentacao", rotulo: "Cozinhar e planejar as refeições" }),
  feira_e_safra: Object.freeze({ tema: "alimentacao", rotulo: "Feira e safra" }),
  custo_da_comida: Object.freeze({ tema: "alimentacao", rotulo: "Custo da comida" }),
  publicidade: Object.freeze({ tema: "alimentacao", rotulo: "Propaganda de alimentos" }),
  orcamento: Object.freeze({ tema: "financas", rotulo: "Orçamento" }),
  lista_de_compras: Object.freeze({ tema: "financas", rotulo: "Lista de compras" }),
  promocao: Object.freeze({ tema: "financas", rotulo: "Promoções e técnicas de venda" }),
  comparar_preco: Object.freeze({ tema: "financas", rotulo: "Comparar preço" }),
  reserva_de_emergencia: Object.freeze({ tema: "financas", rotulo: "Reserva de emergência" }),
  poupanca: Object.freeze({ tema: "financas", rotulo: "Poupança" }),
  imprevistos: Object.freeze({ tema: "financas", rotulo: "Imprevistos" }),
  juros_compostos: Object.freeze({ tema: "financas", rotulo: "Juros compostos" }),
  cartao_de_credito: Object.freeze({ tema: "financas", rotulo: "Cartão de crédito" }),
  juros_do_rotativo: Object.freeze({ tema: "financas", rotulo: "Rotativo do cartão" }),
  parcelamento: Object.freeze({ tema: "financas", rotulo: "Parcelamento" }),
  teto_dos_juros: Object.freeze({ tema: "financas", rotulo: "Limite dos juros do cartão" }),
  sair_das_dividas: Object.freeze({ tema: "financas", rotulo: "Sair das dívidas" }),
  projetos_da_casa: Object.freeze({ tema: "financas", rotulo: "Projetos e melhorias da casa" }),
});

/** Grupo NOVA de um alimento (regras/produtos.js) → assunto. */
export const ASSUNTO_DO_GRUPO_NOVA = Object.freeze({
  in_natura: "in_natura",
  ingrediente_culinario: "ingrediente_culinario",
  processado: "processado",
  ultraprocessado: "ultraprocessado",
});

/** Situação do balanço do mês (src/nucleo/regras/balanco.js) → assunto. */
export const ASSUNTO_DA_SITUACAO = Object.freeze({
  positivo: "poupanca",
  zerado: "orcamento",
  coberto_pela_reserva: "reserva_de_emergencia",
  negativo: "juros_do_rotativo",
});

/** Taxa das consequências do núcleo (VALORES_DAS_CONSEQUENCIAS) → assunto. */
export const ASSUNTO_DA_CONSEQUENCIA = Object.freeze({
  jurosCartao: "juros_do_rotativo",
  jurosParcelado: "parcelamento",
  tetoDeEncargos: "teto_dos_juros",
  rendimentoReserva: "poupanca",
});

/** Assuntos de finanças do minijogo de compras em cartões (além dos grupos NOVA). */
export const ASSUNTOS_DO_MINIJOGO_DE_COMPRAS = Object.freeze(["promocao", "lista_de_compras", "comparar_preco", "orcamento"]);

const descrever = (valor) => (typeof valor === "string" ? `o texto ${JSON.stringify(valor)}` : String(valor));

/** Um dos ids de `opcoes`. */
function umDe(opcoes) {
  const validos = Object.keys(opcoes);
  return (valor, caminho) =>
    typeof valor === "string" && Object.hasOwn(opcoes, valor)
      ? []
      : [`${caminho}: precisa ser um destes valores: ${validos.join(", ")}; recebi ${descrever(valor)}.`];
}

const FORMATO_ID = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
const ID = texto({ maximo: 50, formato: FORMATO_ID, explicacaoDoFormato: "o formato minusculas_com_sublinhado" });

// https:// e o domínio gov.br ou um subdomínio dele ("www.bcb.gov.br"); nada
// depois de "gov.br" além de uma barra ("gov.br.exemplo.com" não passa).
const URL_OFICIAL = /^https:\/\/(?:[a-z0-9-]+\.)*gov\.br(?:\/\S*)?$/;

export const CAMPOS_DA_FONTE = Object.freeze({
  titulo: texto({ maximo: 120 }),
  orgao: texto({ maximo: 80 }),
  ano: inteiro({ minimo: ANO_MINIMO_DA_FONTE, maximo: ANO_MAXIMO_DA_FONTE }),
  consulta: texto({ formato: /^\d{4}-(?:0[1-9]|1[0-2])$/, explicacaoDoFormato: "o mês e o ano em que a fonte foi lida, no formato AAAA-MM" }),
  url: texto({ maximo: 300, formato: URL_OFICIAL, explicacaoDoFormato: "um endereço https:// oficial, em gov.br ou num subdomínio dele" }),
});
const validarFonte = objeto(CAMPOS_DA_FONTE);

const ehObjetoSimples = (valor) =>
  valor !== null && typeof valor === "object" && !Array.isArray(valor) && Object.getPrototypeOf(valor) === Object.prototype;

/** Cadastro de fontes: id → fonte completa; pelo menos uma. */
function cadastroDeFontes(valor, caminho) {
  if (!ehObjetoSimples(valor)) return [`${caminho}: precisa ser um objeto com as fontes (id → fonte); recebi ${Array.isArray(valor) ? "uma lista" : descrever(valor)}.`];
  const ids = Object.keys(valor);
  if (ids.length === 0) return [`${caminho}: precisa ter pelo menos uma fonte.`];
  return ids.flatMap((id) => [...ID(id, `${caminho} (id ${JSON.stringify(id)})`), ...validarFonte(valor[id], `${caminho}.${id}`)]);
}

// Página ("p. 47", "p. 110-111") ou artigo ("Art. 28", "Arts. 1º e 2º").
const LOCAL = /(?:^|[\s,(])(?:p\. \d+|Arts?\. \d+)/u;
const validarLocal = texto({ maximo: 60, formato: LOCAL, explicacaoDoFormato: 'a página ("p. 47") ou o artigo ("Art. 28") na fonte' });

// Fim de frase: ponto, interrogação, exclamação ou reticências seguidos de
// espaço (o fim do texto não abre frase nova).
const FIM_DE_FRASE = /[.?!…]+(?=\s)/u;

const validarTamanho = texto({ maximo: TAMANHO_MAXIMO_TEXTO });

// Um ano solto, de quatro algarismos: o único número aceito, e só se for o ano
// da fonte do texto (conferido na lista, que conhece as fontes).
const ANO_NO_TEXTO = /(?<!\d)\d{4}(?!\d)/g;

/**
 * O texto de uma dica: tamanho, até duas frases, frase bem formada (maiúscula
 * no começo, ponto, interrogação ou reticências no fim, sem quebra de linha, sem
 * espaço nas pontas e sem frases coladas) e sem algarismo além de um ano.
 */
function textoDaDica(valor, caminho) {
  const erros = validarTamanho(valor, caminho);
  if (erros.length > 0) return erros;
  if (valor.length < TAMANHO_MINIMO_TEXTO) return [`${caminho}: precisa ter pelo menos ${TAMANHO_MINIMO_TEXTO} caracteres; recebi ${valor.length} caracteres.`];
  const problemas = [];
  const quantasFrases = valor.split(new RegExp(FIM_DE_FRASE, "gu")).filter((trecho) => trecho.trim() !== "").length;
  if (quantasFrases > MAXIMO_DE_FRASES) problemas.push(`${caminho}: pode ter no máximo duas frases; recebi ${quantasFrases}.`);
  if (!/^\p{Lu}/u.test(valor) || !/[.?…]$/u.test(valor) || /\n/.test(valor)) {
    problemas.push(`${caminho}: precisa começar com maiúscula, terminar com ponto (ou interrogação ou reticências) e ficar numa linha só.`);
  }
  if (/[.?!…;:,]\p{L}/u.test(valor)) problemas.push(`${caminho}: tem pontuação colada na palavra seguinte; ponha um espaço.`);
  if (/\d/.test(valor.replace(ANO_NO_TEXTO, ""))) {
    problemas.push(`${caminho}: não pode ter algarismo; taxas e valores ficam no núcleo, com a fonte e a data deles.`);
  }
  return problemas;
}

export const CAMPOS_DO_TEXTO = Object.freeze({
  id: ID,
  tema: umDe(TEMAS),
  assunto: umDe(ASSUNTOS),
  texto: textoDaDica,
  fonte: objeto({ id: texto({ maximo: 50 }), local: validarLocal }),
});
const validarCamposDoTexto = objeto(CAMPOS_DO_TEXTO);

/** Lista de textos: formato de cada um, tema do assunto, fonte cadastrada e id sem repetição. */
function listaDeTextos(valor, caminho, fontes) {
  if (!Array.isArray(valor)) {
    return [`${caminho}: precisa ser uma lista; recebi ${valor !== null && typeof valor === "object" ? "um objeto" : descrever(valor)}.`];
  }
  const erros = [];
  const ids = new Map();
  valor.forEach((item, indice) => {
    const onde = caminhoDoProduto(caminho, indice, item);
    const doTexto = validarCamposDoTexto(item, onde);
    erros.push(...doTexto);
    if (doTexto.length > 0) return;
    const temaDoAssunto = ASSUNTOS[item.assunto].tema;
    if (item.tema !== temaDoAssunto) {
      erros.push(`${onde}.tema: o assunto ${JSON.stringify(item.assunto)} é do tema ${JSON.stringify(temaDoAssunto)}; recebi ${descrever(item.tema)}.`);
    }
    if (ehObjetoSimples(fontes) && !Object.hasOwn(fontes, item.fonte.id)) {
      erros.push(`${onde}.fonte.id: precisa ser uma das fontes de "fontes" (${Object.keys(fontes).join(", ")}); recebi ${descrever(item.fonte.id)}.`);
    } else if (ehObjetoSimples(fontes)) {
      const ano = fontes[item.fonte.id]?.ano;
      for (const [achado] of item.texto.matchAll(ANO_NO_TEXTO)) {
        if (Number(achado) !== ano) erros.push(`${onde}.texto: o ano ${achado} não é o da fonte (${ano}); o único número aceito é o ano da fonte.`);
      }
    }
    if (ids.has(item.id)) erros.push(`${onde}.id: repete o id de textos[${ids.get(item.id)}].`);
    else ids.set(item.id, indice);
  });
  return erros;
}

const validarArquivo = objeto({ versao: igual(VERSAO_TEXTOS), fontes: cadastroDeFontes, textos: () => [] });

/**
 * Valida o arquivo de textos (`dados/textos.json`). Devolve
 * `{ ok: true, valor }`, com uma cópia congelada, ou `{ ok: false, erros }`.
 */
export const validarTextos = criarValidacao("textos", (valor, caminho) => {
  const erros = validarArquivo(valor, caminho);
  if (ehObjetoSimples(valor) && Object.hasOwn(valor, "textos")) erros.push(...listaDeTextos(valor.textos, `${caminho}.textos`, valor.fontes));
  return erros;
});

function conferirAssunto(assunto) {
  if (typeof assunto !== "string" || !Object.hasOwn(ASSUNTOS, assunto)) {
    throw new RangeError(`Assunto desconhecido: ${descrever(assunto)}. Os assuntos são: ${Object.keys(ASSUNTOS).join(", ")}.`);
  }
}

/** Textos de um assunto, na ordem do arquivo; `dados` é o valor de `validarTextos`. */
export function textosDoAssunto(dados, assunto) {
  conferirAssunto(assunto);
  return dados.textos.filter((item) => item.assunto === assunto);
}

/**
 * Um texto do assunto, sorteado com a semente (a mesma semente dá o mesmo
 * texto), com a fonte completa (título, órgão, ano, consulta, URL e local) e
 * congelado. `evitar` são ids já mostrados: a escolha fica entre os outros e,
 * se não sobrar nenhum, volta a todos do assunto. `dados` é o valor de
 * `validarTextos`. Assunto desconhecido lança RangeError; semente que não é
 * inteira, TypeError (de criarAleatorio).
 */
export function escolherTexto(dados, assunto, semente, { evitar = [] } = {}) {
  const doAssunto = textosDoAssunto(dados, assunto);
  const aleatorio = criarAleatorio(semente);
  if (doAssunto.length === 0) throw new RangeError(`O assunto ${JSON.stringify(assunto)} não tem textos.`);
  const evitados = new Set(evitar);
  const restantes = doAssunto.filter((item) => !evitados.has(item.id));
  const candidatos = restantes.length > 0 ? restantes : doAssunto;
  const escolhido = candidatos[aleatorio.inteiro(0, candidatos.length - 1)];
  return Object.freeze({
    id: escolhido.id,
    tema: escolhido.tema,
    assunto: escolhido.assunto,
    texto: escolhido.texto,
    fonte: Object.freeze({ ...dados.fontes[escolhido.fonte.id], local: escolhido.fonte.local }),
  });
}
