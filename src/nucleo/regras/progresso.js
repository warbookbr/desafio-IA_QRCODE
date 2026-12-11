// Progresso salvo só no navegador (núcleo 5): o início do mês (com a
// dificuldade, o bem-estar, a reserva, o cartão e a casa), gravado no começo de
// cada mês (decisão da etapa 2) numa chave versionada. Regras puras: quem lê e
// grava o localStorage é a interface; aqui o texto entra e sai como texto. O
// que não serve (JSON inválido, campo fora do formato, outra versão) recomeça
// a partida com um aviso claro e é apagado, sem quebrar. Vem do PR #17,
// fechado sem merge; a versão continua 1 porque aquele formato nunca foi publicado.
import { iniciarMes } from "./mes.js";

/** Versão do formato salvo: sobe quando o início do mês muda de formato. */
export const VERSAO_DO_PROGRESSO = 1;
const PREFIXO = "corrida-do-carrinho.progresso.";
export const CHAVE_DO_PROGRESSO = `${PREFIXO}v${VERSAO_DO_PROGRESSO}`;

export const AVISO_PROGRESSO_DANIFICADO =
  "O progresso salvo neste navegador estava danificado e não deu para ler. O jogo recomeçou do mês 1.";
export const AVISO_PROGRESSO_ANTIGO =
  "O progresso salvo neste navegador é de outra versão do jogo, que não serve mais. O jogo recomeçou do mês 1.";

/** Chaves de progresso que não são a da versão atual (de outras versões). */
export function chavesAntigasDoProgresso(chaves) {
  return chaves.filter((chave) => chave.startsWith(PREFIXO) && chave !== CHAVE_DO_PROGRESSO);
}

/** Confere o início pelas regras do mês: devolve os erros (lista vazia se serve). */
function errosDoInicio(inicio) {
  try {
    iniciarMes(inicio);
    return [];
  } catch (erro) {
    return [erro instanceof Error ? erro.message : String(erro)];
  }
}

/** Texto a gravar para o início do mês. Lança RangeError se o início não serve. */
export function gravarProgresso(inicio) {
  const erros = errosDoInicio(inicio);
  if (erros.length > 0) throw new RangeError(`Progresso inválido, não foi salvo:\n${erros.join("\n")}`);
  return JSON.stringify({ versao: VERSAO_DO_PROGRESSO, inicio });
}

function congelar(valor) {
  if (valor !== null && typeof valor === "object") {
    for (const filho of Object.values(valor)) congelar(filho);
    Object.freeze(valor);
  }
  return valor;
}

const ehObjeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);

/**
 * Lê o progresso: `texto` é o que está na chave atual (ou null) e
 * `chavesAntigas`, as chaves de versões antigas que existem. Devolve
 * `{ inicio, aviso, apagar }`: o início do mês (congelado) ou null para um
 * jogo novo, o aviso para o jogador (ou null) e as chaves a apagar.
 */
export function lerProgresso({ texto, chavesAntigas = [] } = {}) {
  const antigas = [...chavesAntigas];
  if (texto === null || texto === undefined) {
    return { inicio: null, aviso: antigas.length > 0 ? AVISO_PROGRESSO_ANTIGO : null, apagar: antigas };
  }
  const recomecar = (aviso) => ({ inicio: null, aviso, apagar: [CHAVE_DO_PROGRESSO, ...antigas] });
  let salvo;
  try {
    salvo = JSON.parse(texto);
  } catch {
    return recomecar(AVISO_PROGRESSO_DANIFICADO);
  }
  if (!ehObjeto(salvo)) return recomecar(AVISO_PROGRESSO_DANIFICADO);
  if (salvo.versao !== VERSAO_DO_PROGRESSO) {
    return recomecar(Number.isInteger(salvo.versao) ? AVISO_PROGRESSO_ANTIGO : AVISO_PROGRESSO_DANIFICADO);
  }
  const chaves = Object.keys(salvo).sort();
  if (chaves.join(",") !== "inicio,versao" || !ehObjeto(salvo.inicio) || errosDoInicio(salvo.inicio).length > 0) {
    return recomecar(AVISO_PROGRESSO_DANIFICADO);
  }
  return { inicio: congelar(salvo.inicio), aviso: null, apagar: antigas };
}
