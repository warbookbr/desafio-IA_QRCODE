// Save v2 da partida (mundo 2a.1): o registro de ações, gravado a cada ação
// na chave casa-em-dia.progresso.v2. Regras puras: quem lê e grava o
// localStorage é a interface; aqui o texto entra e sai como texto. Ler refaz
// as ações pela partida; o que não serve (JSON inválido, outra versão, campo
// fora do formato ou ação que não vale) recomeça com um aviso e manda apagar.
import { refazerPartida } from "./partida.js";

export const VERSAO_DA_PARTIDA = 2;
const PREFIXO = "casa-em-dia.progresso.";
export const CHAVE_DA_PARTIDA = `${PREFIXO}v${VERSAO_DA_PARTIDA}`;

export const AVISO_PARTIDA_DANIFICADA = "O progresso salvo neste navegador estava danificado e não deu para ler. O jogo recomeçou do mês 1.";
export const AVISO_PARTIDA_ANTIGA = "O progresso salvo neste navegador é de outra versão do jogo, que não serve mais. O jogo recomeçou do mês 1.";

/** Chaves de progresso do jogo que não são a da versão atual. */
export function chavesAntigasDaPartida(chaves) {
  return chaves.filter((chave) => chave.startsWith(PREFIXO) && chave !== CHAVE_DA_PARTIDA);
}

/** Texto a gravar: só o registro (semente, dificuldade e ações). */
export function gravarPartida(partida) {
  return JSON.stringify({ versao: VERSAO_DA_PARTIDA, semente: partida.semente, dificuldade: partida.dificuldade, acoes: partida.acoes });
}

const ehObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/**
 * Lê o save: `texto` (ou null) e as chaves antigas que existem. Devolve
 * `{ partida, aviso, apagar }`: a partida refeita (ou null para um jogo novo),
 * o aviso para o jogador (ou null) e as chaves a apagar.
 */
export function lerPartida({ texto, chavesAntigas = [] } = {}, roteiro) {
  const antigas = [...chavesAntigas];
  if (texto === null || texto === undefined) return { partida: null, aviso: antigas.length > 0 ? AVISO_PARTIDA_ANTIGA : null, apagar: antigas };
  const recomecar = (aviso) => ({ partida: null, aviso, apagar: [CHAVE_DA_PARTIDA, ...antigas] });
  let salvo;
  try {
    salvo = JSON.parse(texto);
  } catch {
    return recomecar(AVISO_PARTIDA_DANIFICADA);
  }
  if (!ehObjeto(salvo)) return recomecar(AVISO_PARTIDA_DANIFICADA);
  if (salvo.versao !== VERSAO_DA_PARTIDA) return recomecar(Number.isInteger(salvo.versao) ? AVISO_PARTIDA_ANTIGA : AVISO_PARTIDA_DANIFICADA);
  if (Object.keys(salvo).sort().join(",") !== "acoes,dificuldade,semente,versao") return recomecar(AVISO_PARTIDA_DANIFICADA);
  const refeita = refazerPartida(salvo, roteiro);
  if (!refeita.ok) return recomecar(AVISO_PARTIDA_DANIFICADA);
  return { partida: refeita.partida, aviso: null, apagar: antigas };
}
