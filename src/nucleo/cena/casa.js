// Cena 3D da casa (núcleo 5): céu, chão, uma casa provisória de blocos e um
// marcador por âncora (porta, horta, fogão, mesa, cama, geladeira). A melhoria
// comprada aparece como peça colorida; a que falta, só como o lugar dela no
// chão. Desenhada sob demanda (sem laço de animação): nada se mexe sozinho,
// o que já respeita o movimento reduzido.
//
// Ponto de troca: quando a frente de Modelos 3D entregar a casa em GLB, ela
// entra por carregarModeloCartoon (URL_DO_MODELO_DA_CASA) e trocarPeloModelo
// leva os marcadores para as âncoras do modelo, pelo nome.
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshToonMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { carregarModeloCartoon, degradeCartoon } from "../../compartilhado/visual/cena/carregar_modelo.js";
import { PALETA } from "../../compartilhado/visual/regras/cores.js";
import { ANCORAS_DA_CASA } from "../regras/ancoras_da_casa.js";

/** Caminho do GLB da casa em public/modelos/, quando existir; até lá, a casa provisória. */
export const URL_DO_MODELO_DA_CASA = null;

const cor = (nome) => PALETA.find((c) => c.nome === nome).cor;
const material = (nome) => new MeshToonMaterial({ color: cor(nome), gradientMap: degradeCartoon() });
const bloco = (nome, [l, a, p], [x, y, z], corNome) => {
  const malha = new Mesh(new BoxGeometry(l, a, p), material(corNome));
  malha.name = nome;
  malha.position.set(x, y, z);
  return malha;
};

// Peça de cada âncora: tamanho [largura, altura, profundidade] e cor da paleta.
const PECAS = {
  "ancora-porta": [[0.9, 1.9, 0.15], "madeira escura"],
  "ancora-horta": [[1.2, 0.5, 0.8], "verde escuro"],
  "ancora-fogao": [[0.8, 0.9, 0.7], "grafite"],
  "ancora-mesa": [[1.4, 0.75, 0.9], "madeira clara"],
  "ancora-cama": [[1.4, 0.5, 2], "azul"],
  "ancora-geladeira": [[0.8, 1.8, 0.7], "branco quente"],
};

function casaProvisoria() {
  const casa = new Group();
  casa.name = "casa-provisoria";
  casa.add(
    bloco("piso", [7, 0.1, 5], [0, 0.05, 0], "areia"),
    bloco("parede-fundo", [7, 2.2, 0.2], [0, 1.1, -2.5], "creme"),
    bloco("parede-esquerda", [0.2, 2.2, 5], [-3.5, 1.1, 0], "creme"),
    bloco("telhado", [7.4, 0.2, 1.2], [0, 2.3, -2.1], "vermelho tomate"),
  );
  return casa;
}

function marcador({ id, posicao }) {
  const grupo = new Group();
  grupo.name = id;
  grupo.position.set(posicao.x, 0, posicao.z);
  const base = new Mesh(new CylinderGeometry(0.55, 0.55, 0.06, 20), material("cinza claro"));
  base.name = "base";
  base.position.y = 0.13;
  const [[l, a, p], corNome] = PECAS[id];
  const peca = bloco("peca", [l, a, p], [0, 0.16 + a / 2, 0], corNome);
  grupo.add(base, peca);
  grupo.userData.presente = false;
  return grupo;
}

/** A cena sem renderizador: `{ cena, camera, marcadores }` (marcadores: Map id → grupo). */
export function montarCenaDaCasa() {
  const cena = new Scene();
  cena.background = new Color(cor("azul céu"));
  const chao = new Mesh(new PlaneGeometry(200, 200), material("verde folha"));
  chao.name = "chao";
  chao.rotation.x = -Math.PI / 2;
  const luzSol = new DirectionalLight(0xffffff, 1.6);
  luzSol.position.set(4, 9, 6);
  cena.add(chao, casaProvisoria(), new HemisphereLight(0xffffff, 0x5d6f5c, 1.3), luzSol);
  const marcadores = new Map(ANCORAS_DA_CASA.map((a) => [a.id, marcador(a)]));
  for (const m of marcadores.values()) cena.add(m);
  const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 300);
  camera.position.set(0.6, 3.0, 7.0);
  camera.lookAt(0.6, 0.6, 0);
  return { cena, camera, marcadores };
}

/** Destaca as âncoras presentes (de ancorasDaCasa): a peça aparece; a que falta, só a base. */
export function atualizarMarcadores(casa, ancoras) {
  for (const { id, presente } of ancoras) {
    const grupo = casa.marcadores.get(id);
    if (!grupo) continue;
    grupo.userData.presente = presente;
    grupo.getObjectByName("peca").visible = presente;
  }
}

/** Posições (no mundo) das âncoras da casa encontradas no modelo, pelo nome: Map id → { x, y, z }. */
export function ancorasDoModelo(modelo) {
  modelo.updateMatrixWorld(true);
  const posicoes = new Map();
  for (const { id } of ANCORAS_DA_CASA) {
    const no = modelo.getObjectByName(id);
    if (!no) continue;
    const { x, y, z } = no.getWorldPosition(new Vector3());
    posicoes.set(id, { x, y, z });
  }
  return posicoes;
}

/** Troca a casa provisória pelo modelo e leva os marcadores às âncoras dele. Devolve as âncoras que faltam no modelo. */
export function trocarPeloModelo(casa, modelo) {
  const provisoria = casa.cena.getObjectByName("casa-provisoria");
  if (provisoria) casa.cena.remove(provisoria);
  casa.cena.add(modelo);
  const posicoes = ancorasDoModelo(modelo);
  const faltando = [];
  for (const [id, grupo] of casa.marcadores) {
    const p = posicoes.get(id);
    if (p) grupo.position.set(p.x, p.y, p.z);
    else faltando.push(id);
  }
  return { faltando };
}

/**
 * Cria a cena dentro de `container`, desenha sob demanda e chama
 * `aoPrimeiroQuadro` depois do primeiro desenho. Lança erro se o WebGL não
 * puder ser usado. Devolve `{ atualizar(ancoras) }`.
 */
export function criarCenaDaCasa(container, { aoPrimeiroQuadro = () => {} } = {}) {
  const renderizador = new WebGLRenderer({ antialias: true });
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderizador.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderizador.domElement);
  const casa = montarCenaDaCasa();
  let primeiro = true;
  const desenhar = () => {
    renderizador.render(casa.cena, casa.camera);
    if (primeiro) {
      primeiro = false;
      requestAnimationFrame(() => aoPrimeiroQuadro());
    }
  };
  const ajustar = () => {
    const largura = container.clientWidth || 320;
    const altura = container.clientHeight || 180;
    renderizador.setSize(largura, altura);
    casa.camera.aspect = largura / altura;
    casa.camera.updateProjectionMatrix();
    desenhar();
  };
  new ResizeObserver(ajustar).observe(container);
  ajustar();
  if (URL_DO_MODELO_DA_CASA) {
    carregarModeloCartoon(URL_DO_MODELO_DA_CASA)
      .then((modelo) => {
        trocarPeloModelo(casa, modelo);
        desenhar();
      })
      .catch((erro) => console.warn("Casa: o modelo não carregou; fica a casa provisória.", erro));
  }
  return {
    atualizar(ancoras) {
      atualizarMarcadores(casa, ancoras);
      desenhar();
    },
  };
}
