// Troca da forma simples pelo GLB do Modelar. Para cada encaixe, procura
// "<peça>-n<nível>.glb" e depois "<peça>.glb" entre os arquivos do manifesto;
// se achar, o modelo entra no lugar da forma simples, no mesmo grupo (mesma
// posição e giro). Os materiais seguem o guia v2 (carregamento em
// src/compartilhado/visual/cena/carregar_modelo.js). Só o arquivo do nível
// pedido é baixado, e cada arquivo uma vez. Pedidos seguidos no mesmo encaixe:
// vale o último. GLB de tamanho diferente do encaixe gera aviso.
import { Box3, Vector3 } from "three";
import { lerModelo } from "../../compartilhado/visual/cena/carregar_modelo.js";
import { escolherGlb } from "../regras/encaixes.js";
import { aplicarNiveisDeMaterial } from "./materiais.js";
import { descartar } from "./descarte.js";
import { criarForma } from "./formas.js";

// Diferença de tamanho (fração e metros) a partir da qual o GLB não bate com o encaixe.
const FOLGA_DE_TAMANHO = { fracao: 0.3, metros: 0.15 };

/**
 * Cria o carregador de modelos: `buscar(arquivo)` devolve o ArrayBuffer do GLB.
 * Cada arquivo é lido uma vez; cada encaixe recebe um clone (materiais próprios,
 * para o destaque e os níveis de material não vazarem para outro encaixe).
 */
export function criarCarregador(buscar) {
  const lidos = new Map();
  const carregar = async (arquivo) => {
    if (!lidos.has(arquivo)) {
      // Se a busca falha, esquece: o próximo pedido tenta de novo.
      const lendo = Promise.resolve()
        .then(() => buscar(arquivo))
        .then(lerModelo);
      lendo.catch(() => lidos.delete(arquivo));
      lidos.set(arquivo, lendo);
    }
    const modelo = (await lidos.get(arquivo)).clone(true);
    modelo.traverse((filho) => {
      if (!filho.isMesh) return;
      // A geometria é a do modelo guardado, dividida entre os clones: não se descarta.
      filho.userData.geometriaDoCache = true;
      filho.material = Array.isArray(filho.material) ? filho.material.map((m) => m.clone()) : filho.material.clone();
    });
    return modelo;
  };
  // Arquivos já avisados por tamanho diferente (um aviso por arquivo).
  carregar.avisados = new Set();
  return carregar;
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
    if (conteudo) descartar(conteudo);
    return null;
  }
  trocarFilho(grupo, conteudo ?? criarForma(encaixe, nivel, niveis));
  grupo.userData.nivel = nivel;
  grupo.userData.fonte = fonte;
  return fonte;
}
