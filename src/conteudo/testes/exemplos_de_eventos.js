// Exemplos de eventos para os testes do conteúdo (etapa 4): um leve, um
// urgente e uma oportunidade válidos, com as opções e a ignorância do leve,
// para cada teste trocar só o campo que quer conferir. Só os testes importam.
export const ESTIMATIVA = Object.freeze({ tipo: "estimativa", descricao: "Estimativa de dezembro de 2026: conserto simples." });
export const nada = Object.freeze({ custoCentavos: 0, escala: "tabela", diasDeTrabalho: 0, saude: 0, energia: 0, bemEstar: 0 });
export const comoSempre = Object.freeze({ id: "como_sempre", custoCentavos: 0, escala: "tabela", diasDeTrabalho: 0, energia: 0, semanas: 0 });
export const solucao = (extra) => ({ ...comoSempre, ...extra });

export const opcao = (extra = {}) => ({
  id: "consertar",
  texto: "Consertar agora",
  agora: { ...nada, custoCentavos: 20000, escala: "imprevisto" },
  aoLongoDoTempo: null,
  risco: null,
  deixaQuebrado: false,
  abreMeta: null,
  origem: ESTIMATIVA,
  necessidades: { comida: { fica: "igual", texto: "A comida continua fresca.", solucao: comoSempre } },
  ...extra,
});

export const esperar = (extra = {}) =>
  opcao({
    id: "esperar",
    texto: "Deixar como está",
    agora: { ...nada },
    aoLongoDoTempo: { custoCentavos: 0, escala: "tabela", saude: 0, energia: 0, bemEstar: -1, por: "mes", vezes: "ate_resolver" },
    deixaQuebrado: true,
    origem: null,
    necessidades: { comida: { fica: "pior", texto: "Parte da comida estraga antes da hora.", solucao: solucao({ id: "caixa_termica", energia: -2, semanas: "ate_resolver" }) } },
    ...extra,
  });

export const passar = (extra = {}) =>
  opcao({ id: "passar", texto: "Deixar passar", agora: { ...nada }, origem: null, necessidades: { comida: { fica: "igual", texto: "As compras seguem iguais.", solucao: comoSempre } }, ...extra });

export const ignorado = (extra = {}) => ({
  por: "mes",
  vezes: 2,
  saude: 0,
  bemEstar: -1,
  pioraPorSemanaPontosBase: 300,
  depois: "vira_evento",
  viraEvento: "geladeira_quebrou",
  necessidades: { comida: { fica: "igual", texto: "A comida continua na geladeira.", solucao: comoSempre } },
  ...extra,
});

export const eventoValido = (extra = {}) => ({
  id: "geladeira_barulho",
  tipo: "leve",
  tema: "eletrodomesticos",
  titulo: "Geladeira barulhenta",
  texto: "A geladeira está fazendo um barulho novo à noite.",
  gatilho: { bens: [{ bem: "geladeira", nivelMinimo: 1, nivelMaximo: 1 }], mesMinimo: 1 },
  pesos: { tranquila: 2, normal: 3, apertada: 3 },
  afeta: ["comida"],
  expiraEm: null,
  seIgnorado: ignorado(),
  licoes: [],
  opcoes: [opcao(), esperar()],
  ...extra,
});

export const urgenteValido = (extra = {}) =>
  eventoValido({ id: "geladeira_quebrou", tipo: "urgente", titulo: "A geladeira parou", texto: "A geladeira parou de gelar de vez.", seIgnorado: null, ...extra });

export const oportunidadeValida = (extra = {}) =>
  eventoValido({
    id: "xepa",
    tipo: "oportunidade",
    tema: "oportunidade",
    titulo: "Xepa da feira",
    texto: "No fim da feira, frutas e verduras estão pela metade do preço.",
    gatilho: { bens: [], mesMinimo: 1 },
    expiraEm: 1,
    seIgnorado: null,
    opcoes: [opcao({ id: "ir", texto: "Passar na xepa", agora: { ...nada, custoCentavos: -3000, energia: -5 } }), passar()],
    ...extra,
  });

export const META = Object.freeze({ nome: "Melhora de emprego", chancePontosBase: 3000, aumentoDaRendaPontosBase: 1500, aPartirDoMes: 6, etapaDoNucleo: 7, origem: ESTIMATIVA });
export const arquivoCom = (...eventos) => ({ versao: 2, metas: { melhora_de_emprego: META }, eventos });
export const completo = (extra = {}) => arquivoCom(eventoValido(extra), urgenteValido());
