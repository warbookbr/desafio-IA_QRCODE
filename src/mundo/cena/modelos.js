// Troca da forma simples pelo GLB do Modelar. Para cada encaixe, procura
// "<peça>-n<nível>.glb" e depois "<peça>.glb" entre os arquivos da lista do
// jogo; se achar, o modelo entra no lugar da forma simples, no mesmo grupo
// (mesma posição e giro). Os materiais seguem o guia v2 (carregamento em
// src/compartilhado/visual/cena/carregar_modelo.js). Só o arquivo do nível
// pedido é baixado, e cada arquivo uma vez: uma falha fica lembrada até
// `esquecerFalhas` (a montagem chama na troca de nível). O arquivo sai do
// cache, com a geometria da GPU, quando nenhum encaixe o usa mais. Pedidos
// seguidos no mesmo encaixe: vale o último. GLB de tamanho diferente do
// encaixe gera aviso.
import { Box3, Vector3 } from "three";
import { lerModelo } from "../../compartilhado/visual/cena/carregar_modelo.js";
import { escolherGlb } from "../regras/encaixes.js";
import { aplicarNiveisDeMaterial } from "./materiais.js";
import { descartar, descartarMaterial } from "./descarte.js";
import { criarForma } from "./formas.js";

// Diferença de tamanho (fração e metros) a partir da qual o GLB não bate com o encaixe.
const FOLGA_DE_TAMANHO = { fracao: 0.3, metros: 0.15 };

/** Devolve à GPU a geometria e os materiais do modelo guardado (o original, de onde saem os clones). */
function descartarGuardado(modelo) {
  modelo.traverse((filho) => {
    if (!filho.isMesh) return;
    filho.geometry.dispose();
    descartarMaterial(filho.material);
  });
}

/**
 * Cria o carregador de modelos: `buscar(arquivo)` devolve o ArrayBuffer do GLB.
 * Cada arquivo é lido uma vez; cada encaixe recebe um clone (materiais próprios,
 * para o destaque e os níveis de material não vazarem para outro encaixe), que
 * conta como um uso até `soltar(arquivo)`.
 */
export function criarCarregador(buscar) {
  const lidos = new Map();
  const usos = new Map();
  const falhas = new Set();
  let descartado = false;
  const carregar = async (arquivo) => {
    if (descartado) throw new Error(`o carregador foi descartado; ${arquivo} não é lido`);
    if (!lidos.has(arquivo)) {
      // Se a busca falha, a falha fica guardada: um pedido por arquivo até esquecerFalhas.
      const lendo = Promise.resolve()
        .then(() => buscar(arquivo))
        .then(lerModelo);
      lendo.catch(() => falhas.add(arquivo));
      lidos.set(arquivo, lendo);
    }
    // O uso conta já no pedido: um arquivo esperado por alguém não sai do cache.
    usos.set(arquivo, (usos.get(arquivo) ?? 0) + 1);
    let guardado;
    try {
      guardado = await lidos.get(arquivo);
      if (descartado) throw new Error(`o carregador foi descartado; ${arquivo} não é montado`);
    } catch (erro) {
      carregar.soltar(arquivo);
      throw erro;
    }
    const modelo = guardado.clone(true);
    modelo.traverse((filho) => {
      if (!filho.isMesh) return;
      // A geometria é a do modelo guardado, dividida entre os clones: só o cache a descarta.
      filho.userData.geometriaDoCache = true;
      filho.material = Array.isArray(filho.material) ? filho.material.map((m) => m.clone()) : filho.material.clone();
    });
    return modelo;
  };
  /** Um encaixe largou o arquivo: sem nenhum uso, ele sai do cache e a geometria volta da GPU. */
  carregar.soltar = (arquivo) => {
    const restantes = (usos.get(arquivo) ?? 0) - 1;
    if (restantes > 0) {
      usos.set(arquivo, restantes);
      return;
    }
    usos.delete(arquivo);
    const lendo = lidos.get(arquivo);
    if (!lendo || falhas.has(arquivo)) return;
    lidos.delete(arquivo);
    lendo.then(descartarGuardado, () => {});
  };
  /** Esquece as falhas: o próximo pedido de um arquivo que falhou tenta de novo. */
  carregar.esquecerFalhas = () => {
    for (const arquivo of falhas) lidos.delete(arquivo);
    falhas.clear();
  };
  /** Descarta tudo o que está guardado e recusa pedidos novos (o mundo foi destruído). */
  carregar.descartarTudo = () => {
    descartado = true;
    for (const [arquivo, lendo] of lidos) if (!falhas.has(arquivo)) lendo.then(descartarGuardado, () => {});
    lidos.clear();
    usos.clear();
    falhas.clear();
  };
  /** Arquivos lidos (ou em leitura) e guardados, em ordem; as falhas lembradas não contam. */
  carregar.emCache = () => [...lidos.keys()].filter((arquivo) => !falhas.has(arquivo)).sort();
  // Arquivos já avisados por tamanho diferente (um aviso por arquivo).
  carregar.avisados = new Set();
  return carregar;
}

/**
 * O que o mundo usa para trocar as formas pelos GLB (cena/montagem.js):
 * `montar(grupo, encaixe, nivel, niveis)`, `esquecerFalhas()`, `descartar()`
 * e `emCache()`, sobre um carregador só.
 */
export function criarMontador({ disponiveis, buscar }) {
  const carregar = criarCarregador(buscar);
  return {
    montar: (grupo, encaixe, nivel, niveis) => montarConteudo(grupo, encaixe, nivel, { disponiveis, carregar, niveis }),
    esquecerFalhas: carregar.esquecerFalhas,
    descartar: carregar.descartarTudo,
    emCache: carregar.emCache,
  };
}

function trocarFilho(grupo, novo) {
  for (const antigo of [...grupo.children]) {
    grupo.remove(antigo);
    descartar(antigo);
  }
  grupo.add(novo);
}

/** Avisa (uma vez por arquivo) se o GLB não tem o tamanho do encaixe: origem ou escala diferente do Modelar. */
function conferirTamanho(conteudo, encaixe, arquivo, avisados) {
  if (avisados.has(arquivo)) return;
  const medida = new Box3().setFromObject(conteudo).getSize(new Vector3()).toArray();
  const fora = medida.some((valor, i) => {
    const esperado = encaixe.tamanho[i];
    const diferenca = Math.abs(valor - esperado);
    return diferenca > FOLGA_DE_TAMANHO.metros && diferenca > esperado * FOLGA_DE_TAMANHO.fracao;
  });
  if (!fora) return;
  avisados.add(arquivo);
  const texto = (lista) => lista.map((v) => v.toFixed(2)).join(" × ");
  console.warn(`Mundo: ${arquivo} tem tamanho ${texto(medida)} m; o encaixe ${encaixe.id} pede ${texto(encaixe.tamanho)} m.`);
}

/**
 * Monta (ou remonta) o conteúdo do grupo de um encaixe no nível dado: o GLB
 * disponível ou a forma simples. Se o GLB falhar, fica a forma simples.
 * Devolve o nome do arquivo usado, "forma-simples", ou null se um pedido mais
 * novo no mesmo grupo passou na frente (este é descartado).
 */
export async function montarConteudo(grupo, encaixe, nivel, { disponiveis = new Set(), carregar = null, niveis = {} } = {}) {
  const pedido = (grupo.userData.pedido ?? 0) + 1;
  grupo.userData.pedido = pedido;
  const arquivo = carregar ? escolherGlb(encaixe.peca, nivel, disponiveis) : null;
  let conteudo = null;
  let fonte = "forma-simples";
  if (arquivo) {
    try {
      conteudo = await carregar(arquivo);
      conteudo.name = "modelo";
      conferirTamanho(conteudo, encaixe, arquivo, carregar.avisados ?? new Set());
      aplicarNiveisDeMaterial(conteudo, niveis);
      fonte = arquivo;
    } catch (erro) {
      console.warn(`Mundo: não foi possível ler ${arquivo}; fica a forma simples.`, erro);
    }
  }
  if (grupo.userData.pedido !== pedido) {
    if (conteudo) {
      descartar(conteudo);
      carregar.soltar?.(arquivo);
    }
    return null;
  }
  const anterior = grupo.userData.fonte;
  trocarFilho(grupo, conteudo ?? criarForma(encaixe, nivel, niveis));
  // O arquivo de antes perde um uso: sem nenhum, ele sai do cache.
  if (anterior && anterior !== "forma-simples") carregar?.soltar?.(anterior);
  grupo.userData.nivel = nivel;
  grupo.userData.fonte = fonte;
  return fonte;
}
