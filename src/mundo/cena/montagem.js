// Montagem dos encaixes no nível de cada um: a forma simples e, depois que os
// GLB ligam (`usarModelos`), a fila de carga aos poucos (regras/carga.js) e as
// trocas de nível. A fila usa o nível atual de cada encaixe e pula o que já
// tem um pedido em voo (uma troca de nível durante a carga vale, e o arquivo
// do nível antigo nem é pedido). A troca de nível esquece as falhas de carga
// (o arquivo é tentado de novo); `destruir` cancela a fila e descarta o cache.
// O encaixe que só aparece comprado (o micro-ondas) fica escondido e só é
// montado, e o GLB dele baixado, quando o nível dele chega a 1.
// Sem renderizador: os testes rodam no Node com os grupos de verdade.
import { montarAosPoucos, ordemDeCarga } from "../regras/carga.js";
import { estaPresente } from "../regras/encaixes.js";
import { descartar } from "./descarte.js";

/**
 * Devolve a vez à página antes de cada modelo: o toque e o quadro passam na
 * frente da carga (mundo 2a.3). Usa o `scheduler.yield` quando há; senão, um
 * quadro e um setTimeout. Fora do navegador (testes), um setTimeout só.
 */
function cederAPagina() {
  if (globalThis.scheduler?.yield) return globalThis.scheduler.yield();
  if (typeof requestAnimationFrame !== "function") return new Promise((pronto) => setTimeout(pronto, 0));
  return new Promise((pronto) => requestAnimationFrame(() => setTimeout(pronto, 0)));
}
import { criarForma } from "./formas.js";

/**
 * `grupos` é o Map id -> Group de cada encaixe; `aoRemontar(id)` é chamado
 * depois de cada remontagem que valeu (a cena refaz materiais, destaque e telhado).
 */
export function criarMontagem({ encaixes, grupos, aoRemontar = () => {} }) {
  const porId = new Map(encaixes.map((encaixe) => [encaixe.id, encaixe]));
  let modelos = null;
  let niveis = {};
  let destruida = false;
  // Pedidos abertos por encaixe.
  const emVoo = new Map();

  const abrir = (id) => emVoo.set(id, (emVoo.get(id) ?? 0) + 1);
  const fechar = (id) => {
    const restantes = emVoo.get(id) - 1;
    if (restantes > 0) emVoo.set(id, restantes);
    else emVoo.delete(id);
  };

  async function remontar(id, nivel) {
    if (destruida) return;
    const encaixe = porId.get(id);
    const grupo = grupos.get(id);
    // O que só aparece depois de comprado (o micro-ondas) não é montado nem baixado antes disso.
    if (!estaPresente(encaixe, niveis)) return;
    if (modelos) {
      abrir(id);
      let fonte;
      try {
        fonte = await modelos.montar(grupo, encaixe, nivel, niveis);
      } finally {
        fechar(id);
      }
      // Um pedido mais novo no mesmo encaixe passou na frente: este não muda nada.
      if (fonte === null || destruida) return;
    } else {
      for (const antigo of [...grupo.children]) {
        grupo.remove(antigo);
        descartar(antigo);
      }
      grupo.add(criarForma(encaixe, nivel, niveis));
      grupo.userData.nivel = nivel;
    }
    aoRemontar(id);
  }

  /** Aplica os níveis ({ alvo: nível }): remonta os encaixes que mudaram. Devolve a promessa das remontagens. */
  function definirNiveis(novos) {
    const antes = niveis;
    niveis = { ...novos };
    // O que só aparece depois de comprado (o micro-ondas) mostra ou esconde pelo nível.
    for (const encaixe of encaixes) if (encaixe.soComprado) grupos.get(encaixe.id).visible = estaPresente(encaixe, niveis);
    const mudaram = Object.entries(novos).filter(
      ([alvo, nivel]) => antes[alvo] !== nivel && grupos.has(alvo) && (grupos.get(alvo).userData.nivel !== nivel || modelos),
    );
    // Troca de nível: um arquivo que falhou na carga é tentado de novo.
    if (mudaram.length > 0) modelos?.esquecerFalhas?.();
    return Promise.all(mudaram.map(([alvo, nivel]) => remontar(alvo, nivel)));
  }

  /** O nível de um encaixe agora: o definido por último, ou o montado, ou o da cena. */
  const nivelDe = (encaixe) => niveis[encaixe.id] ?? grupos.get(encaixe.id).userData.nivel ?? encaixe.nivel ?? 1;

  /**
   * Liga os GLB: `montador` tem `montar(grupo, encaixe, nivel, niveis)` (cena/modelos.js),
   * e pode ter `esquecerFalhas()` e `descartar()`. A casa primeiro, depois o resto
   * aos poucos (até 4 pedidos ao mesmo tempo), cada um no nível atual.
   */
  async function usarModelos(montador) {
    if (destruida) return;
    modelos = montador;
    await montarAosPoucos(ordemDeCarga(encaixes), (encaixe) => (emVoo.has(encaixe.id) ? null : remontar(encaixe.id, nivelDe(encaixe))), {
      parar: () => destruida,
      ceder: cederAPagina,
    });
  }

  /** Cancela a fila (nada novo começa) e descarta o cache dos GLB. */
  function destruir() {
    if (destruida) return;
    destruida = true;
    modelos?.descartar?.();
  }

  return { definirNiveis, usarModelos, destruir, niveis: () => niveis };
}
