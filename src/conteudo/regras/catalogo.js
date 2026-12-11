// Leitura pura dos catálogos da etapa 4 para o núcleo (etapa 6) e o mundo: os
// bens em níveis com os preços e os encaixes do mundo, e os eventos com as
// opções, validados uma vez e congelados, e as funções puras para usá-los.
// Arquivo inválido lança erro na carga, em português (os testes do conteúdo
// garantem que não acontece). Não importa o gate nem a lista de marcas.
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import dadosDosBens from "../dados/bens.json" with { type: "json" };
import dadosDosEventos from "../dados/eventos.json" with { type: "json" };
import { validarBens } from "./bens.js";
import { validarEventos } from "./eventos.js";

export { bemPeloId, encaixesDoBem, precoDoNivel, servicoDoBem, valoresDoMesDaFamilia } from "./bens.js";
export { bensIniciais, eventosPossiveis, sortearEvento } from "./eventos.js";
export {
  custoCobrado,
  custoComIntensidade,
  custoComPiora,
  custoDaFalta,
  dominanciasDoEvento,
  energiaDaSemana,
  ganhoDaHoraExtra,
  opcaoDeIgnorar,
  opcoesDoEvento,
  resumoDaOpcao,
  semanasDePiora,
} from "./resumo_dos_eventos.js";

function exigir(validacao, nome) {
  if (!validacao.ok) throw new Error(`O catálogo ${nome} do conteúdo é inválido:\n${validacao.erros.join("\n")}`);
  return validacao.valor;
}

/** Os bens em níveis (`dados/bens.json`), validados e congelados. */
export const CATALOGO_DE_BENS = exigir(validarBens(dadosDosBens), "dos bens");

/** Os eventos (`dados/eventos.json`), validados contra os bens e congelados. */
export const CATALOGO_DE_EVENTOS = exigir(validarEventos(dadosDosEventos, CATALOGO_DE_BENS), "dos eventos");
