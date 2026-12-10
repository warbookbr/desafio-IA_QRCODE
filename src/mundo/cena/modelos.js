// Troca da forma simples pelo GLB do Modelar. Para cada encaixe, procura
// "<peça>-n<nível>.glb" e depois "<peça>.glb" entre os arquivos do manifesto;
// se achar, o modelo entra no lugar da forma simples, no mesmo grupo (mesma
// posição e giro). Os materiais seguem o guia v2: MeshStandardMaterial, metal
// zero, aspereza da paleta pelo nome do material e normais calculadas na carga.
import { MeshStandardMaterial } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { escolherGlb } from "../regras/encaixes.js";
import { aspereza, ehDaPaleta } from "../regras/paleta.js";
import { aplicarNiveisDeMaterial } from "./materiais.js";
import { criarForma } from "./formas.js";

function paraEstiloV2(material) {
  const padrao = material instanceof MeshStandardMaterial ? material : new MeshStandardMaterial({ name: material.name, color: material.color });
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
  return async (arquivo) => {
    if (!lidos.has(arquivo)) lidos.set(arquivo, buscar(arquivo).then(lerModelo));
    const modelo = (await lidos.get(arquivo)).clone(true);
    modelo.traverse((filho) => {
      if (filho.isMesh) filho.material = Array.isArray(filho.material) ? filho.material.map((m) => m.clone()) : filho.material.clone();
    });
    return modelo;
  };
}

function trocarFilho(grupo, novo) {
  for (const antigo of [...grupo.children]) {
    grupo.remove(antigo);
    antigo.traverse((f) => f.isMesh && f.geometry.dispose());
  }
  grupo.add(novo);
}

/**
 * Monta (ou remonta) o conteúdo do grupo de um encaixe no nível dado: o GLB
 * disponível ou a forma simples. Se o GLB falhar, fica a forma simples.
 * Devolve o nome do arquivo usado, ou "forma-simples".
 */
export async function montarConteudo(grupo, encaixe, nivel, { disponiveis = new Set(), carregar = null, niveis = {} } = {}) {
  const arquivo = carregar ? escolherGlb(encaixe.peca, nivel, disponiveis) : null;
  let conteudo = null;
  let fonte = "forma-simples";
  if (arquivo) {
    try {
      conteudo = await carregar(arquivo);
      conteudo.name = "modelo";
      aplicarNiveisDeMaterial(conteudo, niveis);
      fonte = arquivo;
    } catch (erro) {
      console.warn(`Mundo: não foi possível ler ${arquivo}; fica a forma simples.`, erro);
    }
  }
  trocarFilho(grupo, conteudo ?? criarForma(encaixe, nivel, niveis));
  grupo.userData.nivel = nivel;
  grupo.userData.fonte = fonte;
  return fonte;
}
