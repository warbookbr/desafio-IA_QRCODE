// Motor de som do jogo: guarda se o som está ligado (preferência no navegador),
// cria o AudioContext só quando há o que tocar com o som ligado e toca receitas
// do nos-sonorizar com o runtime copiado, ligadas num barramento do jogo.
// Desligado, não cria nem toca nada.
import { somNucleo } from "./nos-sonorizar/somnucleo.js";
import { construirGrafo } from "./nos-sonorizar/somweb.js";
import { CHAVE_PREFERENCIA, lerPreferencia, valorDaPreferencia } from "./regras/preferencia.js";

function contextoDoNavegador() {
  const Contexto = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return Contexto ? new Contexto() : null;
}

function armazenamentoDoNavegador() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // acesso bloqueado (modo privado, cookies desligados)
  }
}

function lerSalvo(armazenamento) {
  try {
    return armazenamento ? armazenamento.getItem(CHAVE_PREFERENCIA) : null;
  } catch {
    return null;
  }
}

function salvar(armazenamento, ligado) {
  try {
    armazenamento?.setItem(CHAVE_PREFERENCIA, valorDaPreferencia(ligado));
  } catch {
    // Sem armazenamento, a preferência vale só nesta visita.
  }
}

/**
 * Cria o motor de som. `criarContexto` e `armazenamento` existem para os testes;
 * no jogo, vêm do navegador.
 */
export function criarMotorDeSom({ criarContexto = contextoDoNavegador, armazenamento = armazenamentoDoNavegador() } = {}) {
  let ligado = lerPreferencia(lerSalvo(armazenamento));
  let contexto = null;
  let barramento = null;
  const ouvintes = new Set();

  // O motor guarda a intenção (`ligado`) e nunca decide por `contexto.state`,
  // que no navegador só muda quando a promessa de suspend/resume resolve.
  // Só é chamada com o som ligado: o contexto nasce no gesto que liga o som ou
  // no primeiro som tocado, e é sempre retomado (resume em contexto rodando é inócuo).
  function contextoPronto() {
    if (!contexto) {
      // Criar o contexto pode lançar (navegador recusa, limite de contextos):
      // vale como sem Web Audio, e a próxima chamada tenta de novo.
      try {
        const novo = criarContexto();
        if (!novo) return null;
        const mestre = novo.createGain();
        mestre.gain.value = 1;
        mestre.connect(novo.destination);
        contexto = novo;
        barramento = mestre;
      } catch {
        return null;
      }
    }
    const ctx = contexto;
    // Se o som foi desligado enquanto o resume corria, suspende de novo.
    ctx.resume().then(() => { if (!ligado) suspender(ctx); }, () => {});
    return ctx;
  }

  function suspender(ctx) {
    ctx.suspend().catch(() => {});
  }

  function mudar(novo) {
    if (novo === ligado) return;
    ligado = novo;
    salvar(armazenamento, ligado);
    if (ligado) contextoPronto();
    else if (contexto) suspender(contexto);
    for (const ouvinte of ouvintes) ouvinte(ligado);
  }

  return {
    get ligado() {
      return ligado;
    },
    ligar: () => mudar(true),
    desligar: () => mudar(false),
    alternar: () => mudar(!ligado),
    /** Recebe (ligado) a cada mudança. */
    aoMudar(ouvinte) {
      ouvintes.add(ouvinte);
    },
    /**
     * Toca uma receita ({ PASSOS, PARAMS, semente }) agora. Devolve { duracao }
     * ou null quando nada toca (som desligado, sem Web Audio ou receita sem saída).
     */
    tocar(receita) {
      if (!ligado) return null;
      const ctx = contextoPronto();
      if (!ctx) return null;
      const grafo = somNucleo(receita.PASSOS, receita.PARAMS ?? {}, receita.semente ?? 0);
      if (grafo.saida === null) return null;
      const { saida, dur } = construirGrafo(grafo, ctx, ctx.currentTime);
      if (!saida) return null;
      saida.connect(barramento);
      return { duracao: dur };
    },
  };
}
