// Troca da forma simples pelo GLB do Modelar. Para cada encaixe, procura
// "<peça>-n<nível>.glb" e depois "<peça>.glb" entre os arquivos do manifesto;
// se achar, o modelo entra no lugar da forma simples, no mesmo grupo (mesma
// posição e giro). Os materiais seguem o guia v2: MeshStandardMaterial, metal
// zero, aspereza da paleta pelo nome do material; normais calculadas na carga
// quando o GLB não as traz (as que vêm do Modelar ficam). Pedidos seguidos no
// mesmo encaixe: vale o último. GLB de tamanho diferente do encaixe gera aviso.
import { Box3, MeshStandardMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { escolherGlb } from "../regras/encaixes.js";
import { aspereza, ehDaPaleta } from "../regras/paleta.js";
import { aplicarNiveisDeMaterial } from "./materiais.js";
import { descartar } from "./descarte.js";
import { criarForma } from "./formas.js";

// Diferença de tamanho (fração e metros) a partir da qual o GLB não bate com o encaixe.
const FOLGA_DE_TAMANHO = { fracao: 0.3, metros: 0.15 };

/** Material no estilo v2. Se não for MeshStandardMaterial, vira um, com a cor, a textura e as cores por vértice. */
export function paraEstiloV2(material) {
  let padrao = material;
  if (!(material instanceof MeshStandardMaterial)) {
    padrao = new MeshStandardMaterial({
      name: material.name,
      color: material.color,
      map: material.map ?? null,
      vertexColors: material.vertexColors,
      transparent: material.transparent,
      opacity: material.opacity,
      side: material.side,
    });
    material.dispose();
  }
  padrao.metalness = 0;
  if (ehDaPaleta(padrao.name)) padrao.roughness = aspereza(padrao.name);
  return padrao;
}

/** Lê um GLB (ArrayBuffer) e prepara a cena: normais calculadas, sombras e materiais do guia v2. */
export async function lerModelo(arrayBuffer) {
  const gltf = await new GLTFLoader().parseAsync(arrayBuffer, "");
  gltf.scene.traverse((filho) => {
    if (!filho.isMesh) return;
    if (!filho.geometry.attributes.normal) filho.geometry.computeVertexNormals();
    filho.material = Array.isArray(filho.material) ? filho.material.map(paraEstiloV2) : paraEstiloV2(filho.material);
    filho.castShadow = true;
    filho.receiveShadow = true;
  });
  return gltf.scene;
}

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
