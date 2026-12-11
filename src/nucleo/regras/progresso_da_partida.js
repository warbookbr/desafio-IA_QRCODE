// Save v2 da partida (mundo 2a.1): o registro de ações, gravado a cada ação
// na chave casa-em-dia.progresso.v2, com a versão das regras e a do roteiro
// (o registro só refaz a mesma partida com as mesmas regras e os mesmos
// preços). Regras puras: quem lê e grava o localStorage é a interface; aqui o
// texto entra e sai como texto. Ler refaz as ações pela partida; o que não
// serve (JSON inválido, outra versão, campo fora do formato ou ação que não
// vale) vira jogo novo com um aviso. Nada é apagado aqui: o save só é
// substituído quando a pessoa começa uma partida nova.
import { VERSAO_DAS_REGRAS, refazerPartida } from "./partida.js";

export const VERSAO_DA_PARTIDA = 2;
export const CHAVE_DA_PARTIDA = `casa-em-dia.progresso.v${VERSAO_DA_PARTIDA}`;

export const AVISO_PARTIDA_DANIFICADA = "O progresso salvo neste navegador estava danificado e não deu para ler. Ao começar, uma partida nova toma o lugar dele.";
export const AVISO_PARTIDA_ANTIGA = "O progresso salvo neste navegador é de outra versão do jogo e não dá para continuar. Ao começar, uma partida nova toma o lugar dele.";

/** A versão do jogo que o save precisa ter: a das regras e a do roteiro. */
export const versaoDoJogo = (roteiro) => `${VERSAO_DAS_REGRAS}/${roteiro.versao}`;

/** Texto a gravar: as versões e o registro (semente, dificuldade e ações). */
export function gravarPartida(partida) {
  return JSON.stringify({ versao: VERSAO_DA_PARTIDA, versaoDoJogo: versaoDoJogo(partida.roteiro), semente: partida.semente, dificuldade: partida.dificuldade, acoes: partida.acoes });
}

const ehObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/**
 * Lê o save (`texto`, ou null). Devolve `{ partida, aviso }`: a partida
 * refeita (ou null para um jogo novo) e o aviso para o jogador (ou null).
 */
export function lerPartida({ texto } = {}, roteiro) {
  if (texto === null || texto === undefined) return { partida: null, aviso: null };
  const novo = (aviso) => ({ partida: null, aviso });
  let salvo;
  try {
    salvo = JSON.parse(texto);
  } catch {
    return novo(AVISO_PARTIDA_DANIFICADA);
  }
  if (!ehObjeto(salvo)) return novo(AVISO_PARTIDA_DANIFICADA);
  if (salvo.versao !== VERSAO_DA_PARTIDA) return novo(Number.isInteger(salvo.versao) ? AVISO_PARTIDA_ANTIGA : AVISO_PARTIDA_DANIFICADA);
  if (salvo.versaoDoJogo !== versaoDoJogo(roteiro)) return novo(AVISO_PARTIDA_ANTIGA);
  if (Object.keys(salvo).sort().join(",") !== "acoes,dificuldade,semente,versao,versaoDoJogo") return novo(AVISO_PARTIDA_DANIFICADA);
  const refeita = refazerPartida(salvo, roteiro);
  if (!refeita.ok) return novo(AVISO_PARTIDA_DANIFICADA);
  return { partida: refeita.partida, aviso: null };
}
