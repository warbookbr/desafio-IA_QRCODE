// Cena mínima da Fase 0b: só chão e luz, para provar o caminho até o Pages.
// O Three.js é importado só aqui, por nome, para o build levar só o necessário.
import {
  Color,
  DirectionalLight,
  GridHelper,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
} from "three";

const COR_FUNDO = 0xdfeee0;
const COR_CHAO = 0x9cb59a;

function montarCena() {
  const cena = new Scene();
  cena.background = new Color(COR_FUNDO);

  const chao = new Mesh(new PlaneGeometry(200, 200), new MeshStandardMaterial({ color: COR_CHAO }));
  chao.rotation.x = -Math.PI / 2;
  const grade = new GridHelper(40, 40, 0x3f5a3c, 0x6c8869);
  grade.position.y = 0.01;

  const luzAmbiente = new HemisphereLight(0xffffff, 0x5d6f5c, 1.2);
  const luzSol = new DirectionalLight(0xffffff, 1.5);
  luzSol.position.set(5, 10, 4);

  cena.add(chao, grade, luzAmbiente, luzSol);
  return cena;
}

/**
 * Cria a cena dentro de `container` e chama `aoPrimeiroQuadro` depois que o
 * primeiro quadro é desenhado. Lança erro se o WebGL não puder ser usado.
 */
export function criarCenaMinima(container, aoPrimeiroQuadro) {
  const renderizador = new WebGLRenderer({ antialias: true });
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderizador.domElement);

  const cena = montarCena();
  const camera = new PerspectiveCamera(55, 1, 0.1, 200);
  camera.position.set(5, 5, 10);
  camera.lookAt(0, 0, 0);

  function ajustarTamanho() {
    const largura = container.clientWidth || window.innerWidth;
    const altura = container.clientHeight || window.innerHeight;
    renderizador.setSize(largura, altura);
    camera.aspect = largura / altura;
    camera.updateProjectionMatrix();
  }
  ajustarTamanho();
  window.addEventListener("resize", ajustarTamanho);

  let primeiroQuadro = true;
  renderizador.setAnimationLoop(() => {
    renderizador.render(cena, camera);
    if (primeiroQuadro) {
      primeiroQuadro = false;
      aoPrimeiroQuadro();
    }
  });
}
