// Contrato dos minijogos: o que o núcleo entrega a um minijogo (o estado do mês)
// e o que o minijogo devolve (o resultado). É o único ponto do núcleo que um
// minijogo pode importar (gate de arquitetura). Dinheiro sempre em centavos
// inteiros. Formato e exemplos em src/nucleo/README.md.
import { centavos, criarValidacao, igual, inteiro, lista, numero, objeto, opcional, texto } from "./validacao.js";

/** Sobe quando um campo muda de sentido ou some; o minijogo pode conferir. */
export const VERSAO_CONTRATO = 1;

/** Saúde, energia e bem-estar vão de 0 a 100. */
export const ESCALA = Object.freeze({ minimo: 0, maximo: 100 });

/**
 * Quanto um minijogo pode mudar a saúde numa partida, para mais ou para menos.
 * Fechado no plano da etapa 2 do núcleo: uma partida move no máximo um décimo da escala.
 */
export const LIMITE_VARIACAO_SAUDE = 10;

/**
 * Teto da soma das variações de saúde de todos os resultados de um mês: o núcleo
 * corta o que passar (o balanço mostra o corte). Com ele, sair de "ruim" para
 * "boa" leva vários meses, e nenhum minijogo, jogado quantas vezes for,
 * compensa sozinho um mês ruim.
 */
export const LIMITE_VARIACAO_SAUDE_MES = 20;

/**
 * Quanto um minijogo pode mudar o bem-estar numa partida (núcleo 5), para mais
 * ou para menos: o mesmo limite da saúde. O campo `variacaoBemEstar` do
 * resultado é opcional (sem ele, vale 0), para os minijogos que já existem.
 */
export const LIMITE_VARIACAO_BEM_ESTAR = 10;

/** Teto da soma das variações de bem-estar de um mês, como o da saúde: o núcleo corta o que passar. */
export const LIMITE_VARIACAO_BEM_ESTAR_MES = 20;

/** Semanas de um mês (núcleo 5): o estado do minijogo pode trazer a semana, de 1 a 4. */
export const SEMANAS_DO_MES = 4;

/** Tamanho máximo do resumo que aparece no balanço do mês. */
export const TAMANHO_MAXIMO_RESUMO = 200;

/** Quantos itens diferentes um resultado pode trazer. */
export const MAXIMO_ITENS = 200;

/** Identificador de um minijogo: o nome da pasta em src/minijogos/. */
export const FORMATO_ID_MINIJOGO = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const EXPLICACAO_ID = "só letras minúsculas sem acento, números e hífens (o nome da pasta do minijogo)";

const esquemaEstadoDoMes = objeto({
  versaoContrato: igual(VERSAO_CONTRATO),
  mes: inteiro({ minimo: 1 }),
  semente: inteiro(),
  saldoCentavos: centavos(),
  saude: inteiro(ESCALA),
  energia: inteiro(ESCALA),
  // Núcleo 5, opcionais (a versão continua 1): o bem-estar e a semana do mês,
  // para os minijogos de lazer e de férias.
  bemEstar: opcional(inteiro(ESCALA)),
  semana: opcional(inteiro({ minimo: 1, maximo: SEMANAS_DO_MES })),
});

const esquemaItem = objeto({
  produto: texto({ maximo: 120 }),
  quantidade: inteiro({ minimo: 1 }),
  precoUnitarioCentavos: centavos({ minimo: 0 }),
});

const esquemaResultado = objeto({
  minijogo: texto({ formato: FORMATO_ID_MINIJOGO, explicacaoDoFormato: EXPLICACAO_ID }),
  variacaoDinheiroCentavos: centavos(),
  variacaoSaude: inteiro({ minimo: -LIMITE_VARIACAO_SAUDE, maximo: LIMITE_VARIACAO_SAUDE }),
  variacaoBemEstar: opcional(inteiro({ minimo: -LIMITE_VARIACAO_BEM_ESTAR, maximo: LIMITE_VARIACAO_BEM_ESTAR })),
  // A parte da lista de compras que a partida comprou, de 0 a 1 (núcleo 5,
  // opcional): com ela, a cesta do mês é medida pelo que foi comprado, e não
  // pelo que foi pago. Só vale para os minijogos de compras.
  coberturaDaCesta: opcional(numero({ minimo: 0, maximo: 1 })),
  itens: lista(esquemaItem, { maximo: MAXIMO_ITENS }),
  resumo: texto({ maximo: TAMANHO_MAXIMO_RESUMO }),
});

/** Valida o estado do mês que o núcleo entrega ao minijogo. */
export const validarEstadoDoMes = criarValidacao("estadoDoMes", esquemaEstadoDoMes);

/** Valida o resultado que o minijogo devolve ao núcleo. */
export const validarResultado = criarValidacao("resultado", esquemaResultado);
