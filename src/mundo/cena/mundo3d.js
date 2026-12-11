// O mundo em 3D: renderizador, luz e ambiente das pranchas do Modelar (regras/luz.js), os encaixes, a
// câmera (estado em regras/camera.js), o toque (raio no clique), o destaque do
// objeto em foco e o telhado que some quando a câmera olha para dentro.
// Desenha só quando algo muda.
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { CAMPO_VERTICAL, aproximar, centralizar, criarCamera, interiorVisivel, passo, posicaoDaCamera, projetarNaTela, reajustar, viajar } from "../regras/camera.js";
import { pulso } from "../regras/destaque.js";
import { ENCAIXES, encaixePorId } from "../regras/encaixes.js";
import { montarAosPoucos, ordemDeCarga } from "../regras/carga.js";
import { LUZ, direcaoDoSol } from "../regras/luz.js";
import { ALVOS_DE_MATERIAL, objetoDoAlvo, objetoPorId } from "../regras/objetos.js";
import { cor } from "../regras/paleta.js";
import { criarEncaixe, criarForma } from "./formas.js";
import { descartar, descartarMaterial } from "./descarte.js";
import { nomeDoRenderizador } from "../../compartilhado/cena/suporte_webgl.js";
import { qualidade, renderizadorDeSoftware } from "../regras/qualidade.js";
import { aplicarNiveisDeMaterial, ehCompartilhado, material } from "./materiais.js";

const SOMEM_COM_O_TELHADO = new Set(["telhado", "fachada", ...ENCAIXES.filter((e) => e.someCom === "fachada").map((e) => e.id)]);
const COR_FUNDO = cor("grama-clara");
// A casca da casa: o toque passa por ela até o objeto colado atrás (janela na parede, móvel no canto).
const CASCA = new Set(["casa", "telhado", "fachada"]);
const ALCANCE_ATRAS_DA_CASCA = 0.6;

function montarLuz(cena, ladoDaSombra) {
  const ceu = new HemisphereLight(LUZ.hemisferio.ceu, LUZ.hemisferio.chao, LUZ.hemisferio.intensidade);
  const sol = new DirectionalLight(LUZ.sol.cor, LUZ.sol.intensidade);
  sol.castShadow = true;
  sol.shadow.mapSize.set(ladoDaSombra, ladoDaSombra);
  sol.shadow.bias = LUZ.sol.sombra.bias;
  sol.shadow.normalBias = LUZ.sol.sombra.normalBias;
  sol.shadow.radius = LUZ.sol.sombra.raio;
  Object.assign(sol.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
  cena.add(ceu, sol, sol.target);
  return sol;
}

// A luz vem de cima e da esquerda de quem olha a tela (-x, +z), como nas pranchas.
const DIRECAO_DO_SOL = direcaoDoSol(22);

function emTodasAsMalhas(objeto, fazer) {
  objeto.traverse((filho) => {
    if (filho.isMesh) fazer(filho);
  });
}

/**
 * `reserva()` diz quanto da tela a interface toma ({ topo, base } em px, medidos);
 * o enquadramento deixa a casa entre os dois.
 */
export function criarMundo3d(container, { reduzido = () => false, aoMudarVista = () => {}, reserva = () => undefined, aoPerderContexto = () => {} } = {}) {
  // Sem placa de vídeo, menos pixels e sombra menor (regras/qualidade.js).
  const ajuste = qualidade({ software: renderizadorDeSoftware(nomeDoRenderizador()), densidadeDaTela: window.devicePixelRatio });
  const renderizador = new WebGLRenderer({ antialias: ajuste.antialias, powerPreference: "high-performance" });
  renderizador.setPixelRatio(ajuste.densidade);
  renderizador.shadowMap.enabled = true;
  renderizador.shadowMap.type = PCFShadowMap;
  renderizador.outputColorSpace = SRGBColorSpace;
  renderizador.toneMapping = ACESFilmicToneMapping;
  renderizador.toneMappingExposure = LUZ.exposicao;
  container.appendChild(renderizador.domElement);

  const cena = new Scene();
  cena.background = new Color(COR_FUNDO);
  cena.fog = new Fog(COR_FUNDO, 60, 140);
  // O ambiente é gerado uma vez; o gerador e a cena de onde ele sai são descartados logo.
  const pmrem = new PMREMGenerator(renderizador);
  const salaDeLuz = new RoomEnvironment();
  const ambiente = pmrem.fromScene(salaDeLuz, LUZ.ambiente.desfoque);
  salaDeLuz.dispose();
  pmrem.dispose();
  cena.environment = ambiente.texture;
  cena.environmentIntensity = LUZ.ambiente.intensidade;
  const sol = montarLuz(cena, ajuste.sombra);

  const chao = new Mesh(new PlaneGeometry(400, 400), material("grama-clara"));
  chao.rotation.x = -Math.PI / 2;
  chao.position.y = -0.02;
  chao.receiveShadow = true;
  cena.add(chao);

  const grupos = new Map();
  const raiz = new Group();
  for (const encaixe of ENCAIXES) {
    const grupo = criarEncaixe(encaixe, encaixe.nivel ?? 1);
    grupos.set(encaixe.id, grupo);
    raiz.add(grupo);
  }
  cena.add(raiz);

  // Materiais próprios para o que some com o telhado: só os da paleta (compartilhados) são clonados.
  function materiaisProprios(id) {
    emTodasAsMalhas(grupos.get(id), (m) => {
      if (Array.isArray(m.material)) m.material = m.material.map((x) => (ehCompartilhado(x) ? x.clone() : x));
      else if (ehCompartilhado(m.material)) m.material = m.material.clone();
    });
  }
  for (const id of SOMEM_COM_O_TELHADO) materiaisProprios(id);

  const anel = new Mesh(new RingGeometry(0.86, 1, 48), new MeshBasicMaterial({ color: new Color(cor("amarelo")), transparent: true, opacity: 0.85, depthWrite: false }));
  anel.rotation.x = -Math.PI / 2;
  anel.visible = false;
  anel.renderOrder = 2;
  cena.add(anel);

  const camera3d = new PerspectiveCamera(CAMPO_VERTICAL, 1, 0.5, 400);
  let tela = { largura: 1, altura: 1 };
  let camera = null;
  let sujo = true;
  let opacidadeTelhado = 1;
  let interiorPedido = false;
  let destacados = [];
  let foco = null;
  let focoAlvo = null;
  let destruido = false;
  // Contadores lidos pelos testes: quadros desenhados e quadros com o telhado no meio da troca.
  let quadrosDesenhados = 0;
  let quadrosDeTransicao = 0;
  let viagem = null;
  let inicioDoPulso = 0;
  let modelos = null;
  let niveisAtuais = {};

  function medir() {
    tela = { largura: container.clientWidth || window.innerWidth, altura: container.clientHeight || window.innerHeight, reserva: reserva() };
  }

  // Ao mudar o tamanho, a câmera fica onde estava (alvo e distância); só os limites mudam.
  function redimensionar() {
    medir();
    renderizador.setSize(tela.largura, tela.altura);
    camera3d.aspect = tela.largura / tela.altura;
    camera3d.updateProjectionMatrix();
    camera = reajustar(camera, tela);
    sujo = true;
  }

  function aplicarCamera() {
    const [x, y, z] = posicaoDaCamera(camera);
    camera3d.position.set(x, y, z);
    camera3d.lookAt(camera.alvo[0], 0, camera.alvo[1]);
    cena.fog.near = camera.distancia * 1.15;
    cena.fog.far = camera.distancia * 2.6;
    sol.target.position.set(camera.alvo[0], 0, camera.alvo[1]);
    sol.position.set(camera.alvo[0] + DIRECAO_DO_SOL[0], DIRECAO_DO_SOL[1], camera.alvo[1] + DIRECAO_DO_SOL[2]);
    const meio = Math.max(18, camera.distancia * 0.6);
    Object.assign(sol.shadow.camera, { left: -meio, right: meio, top: meio, bottom: -meio });
    sol.shadow.camera.updateProjectionMatrix();
  }

  function aplicarTelhado() {
    const visivel = opacidadeTelhado > 0.01;
    for (const id of SOMEM_COM_O_TELHADO) {
      const grupo = grupos.get(id);
      grupo.visible = visivel;
      emTodasAsMalhas(grupo, (m) => {
        m.material.transparent = opacidadeTelhado < 0.999;
        m.material.opacity = opacidadeTelhado;
        m.material.depthWrite = opacidadeTelhado > 0.5;
        m.castShadow = opacidadeTelhado > 0.5;
      });
    }
  }

  const raio = new Raycaster();
  const naTela = new Vector2();

  function visivelDeVerdade(objeto) {
    for (let o = objeto; o; o = o.parent) if (!o.visible) return false;
    return true;
  }

  function encaixeDe(objeto) {
    for (let o = objeto; o; o = o.parent) if (o.userData?.encaixe) return o.userData.encaixe;
    return null;
  }

  /**
   * O que está sob um ponto da tela (px): { objeto, alvo }, { casa: true } no
   * telhado ou na fachada, ou null. Paredes, telhado e fachada não escondem o
   * que está colado neles: se o raio acha uma janela, porta ou móvel logo
   * depois deles (até ALCANCE_ATRAS_DA_CASCA), vale o objeto.
   */
  function tocar(x, y) {
    // A câmera do Three.js segue o estado agora, sem esperar o próximo quadro.
    aplicarCamera();
    camera3d.updateMatrixWorld();
    naTela.set((x / tela.largura) * 2 - 1, -(y / tela.altura) * 2 + 1);
    raio.setFromCamera(naTela, camera3d);
    const achados = raio.intersectObject(raiz, true).filter((i) => visivelDeVerdade(i.object));
    if (achados.length === 0) return null;
    const primeiro = achados[0];
    const objetoColado = CASCA.has(encaixeDe(primeiro.object))
      ? achados.find((i) => !CASCA.has(encaixeDe(i.object)) && i.distance - primeiro.distance <= ALCANCE_ATRAS_DA_CASCA)
      : null;
    const achado = objetoColado ?? primeiro;
    const encaixe = encaixeDe(achado.object);
    if (encaixe === "telhado" || encaixe === "fachada") return { casa: true };
    const alvo = encaixe === "casa" && ALVOS_DE_MATERIAL.includes(achado.object.material.name) ? achado.object.material.name : encaixe;
    const objeto = objetoDoAlvo(alvo);
    return objeto ? { objeto, alvo } : null;
  }

  // Destaque leve: cor própria com um brilho amarelo nas malhas do objeto e um anel no chão.
  function limparDestaque() {
    for (const { malha, original } of destacados) {
      malha.material.dispose();
      malha.material = original;
      // A malha saiu numa remontagem enquanto brilhava: o original fica sem dono.
      if (!malha.parent) descartarMaterial(original);
    }
    destacados = [];
    anel.visible = false;
  }

  function destacar(objetoId, alvo = null) {
    limparDestaque();
    // Um objeto novo em foco pulsa de novo; o mesmo, depois de remontar, não.
    if (objetoId !== foco) {
      inicioDoPulso = performance.now();
      pulsoParado = false;
    }
    foco = objetoId;
    focoAlvo = alvo;
    sujo = true;
    if (!objetoId) return;
    const objeto = objetoPorId(objetoId);
    for (const a of objeto.alvos) {
      const ehMaterial = ALVOS_DE_MATERIAL.includes(a);
      const grupo = grupos.get(ehMaterial ? "casa" : a);
      emTodasAsMalhas(grupo, (malha) => {
        if (ehMaterial && malha.material.name !== a) return;
        const original = malha.material;
        const brilho = original.clone();
        brilho.emissive = new Color(cor("amarelo"));
        brilho.emissiveIntensity = pulso(pulsoParado ? Infinity : performance.now() - inicioDoPulso).intensidade;
        malha.material = brilho;
        destacados.push({ malha, original });
      });
    }
    const encaixe = encaixePorId(alvo && objeto.alvos.includes(alvo) ? alvo : objeto.foco);
    if (encaixe) {
      const raioDoAnel = Math.max(0.55, Math.hypot(encaixe.tamanho[0], encaixe.tamanho[2]) * 0.55);
      anel.scale.setScalar(raioDoAnel);
      anel.position.set(encaixe.pos[0], (encaixe.origem === "interior" ? 0.11 : 0.06) + 0.01, encaixe.pos[2]);
      anel.visible = encaixe.pos[1] < 0.5;
    }
  }

  // O pulso dura poucos ciclos (regras/destaque.js); depois fica parado e o mundo não redesenha.
  let pulsoParado = true;
  // Conta pelo relógio (não pelos quadros): num aparelho lento, o pulso dura o mesmo tanto.
  function pulsar(agora) {
    if (!foco || pulsoParado) return false;
    const { intensidade, opacidadeAnel, acabou } = pulso(agora - inicioDoPulso, { reduzido: reduzido() });
    for (const { malha } of destacados) malha.material.emissiveIntensity = intensidade;
    anel.material.opacity = opacidadeAnel;
    pulsoParado = acabou;
    return true;
  }

  async function remontar(id, nivel) {
    const encaixe = encaixePorId(id);
    const grupo = grupos.get(id);
    if (modelos) {
      // Um pedido mais novo no mesmo encaixe passou na frente: este não muda nada.
      if ((await modelos(grupo, encaixe, nivel, niveisAtuais)) === null || destruido) return;
    } else {
      for (const antigo of [...grupo.children]) {
        grupo.remove(antigo);
        descartar(antigo);
      }
      grupo.add(criarForma(encaixe, nivel, niveisAtuais));
      grupo.userData.nivel = nivel;
    }
    if (SOMEM_COM_O_TELHADO.has(id)) materiaisProprios(id);
    if (foco) destacar(foco, focoAlvo);
    aplicarTelhado();
    sujo = true;
  }

  /** Aplica os níveis: remonta os encaixes que mudaram e recolore os materiais da casa. */
  function definirNiveis(niveis) {
    const antes = niveisAtuais;
    niveisAtuais = { ...niveis };
    const tarefas = [];
    for (const [alvo, nivel] of Object.entries(niveis)) {
      if (antes[alvo] === nivel) continue;
      if (ALVOS_DE_MATERIAL.includes(alvo)) continue;
      if (grupos.has(alvo) && (grupos.get(alvo).userData.nivel !== nivel || modelos)) tarefas.push(remontar(alvo, nivel));
    }
    const [focoAntes, alvoAntes] = [foco, focoAlvo];
    limparDestaque();
    aplicarNiveisDeMaterial(grupos.get("casa"), niveisAtuais);
    if (focoAntes) destacar(focoAntes, alvoAntes);
    sujo = true;
    return Promise.all(tarefas);
  }

  /** Liga os GLB do manifesto: `montar(grupo, encaixe, nivel, niveis)` vem de cena/modelos.js. */
  async function usarModelos(montador) {
    modelos = montador;
    // A casa primeiro, depois o resto aos poucos (até 4 pedidos ao mesmo tempo), cada um no nível em uso.
    await montarAosPoucos(ordemDeCarga(ENCAIXES), (e) => remontar(e.id, grupos.get(e.id).userData.nivel ?? e.nivel ?? 1));
  }

  let ultimo = performance.now();
  let primeiroQuadro = null;

  function quadro(agora) {
    const dt = Math.min(64, agora - ultimo);
    ultimo = agora;
    let movida = passo(camera, dt);
    if (viagem) {
      const viajada = viajar(movida, viagem, dt, { reduzido: reduzido() });
      if (viajada === movida) viagem = null;
      movida = viajada;
    }
    let mudouVista = movida !== camera;
    camera = movida;
    const focoInterior = interiorPedido;
    const alvoTelhado = interiorVisivel(camera, { focoInterior }) ? 0 : 1;
    if (opacidadeTelhado !== alvoTelhado) {
      opacidadeTelhado = aproximar(opacidadeTelhado, alvoTelhado, dt, { reduzido: reduzido() });
      aplicarTelhado();
      sujo = true;
    }
    if (pulsar(agora)) sujo = true;
    if (opacidadeTelhado > 0 && opacidadeTelhado < 1) quadrosDeTransicao += 1;
    if (sujo || mudouVista) {
      aplicarCamera();
      renderizador.render(cena, camera3d);
      quadrosDesenhados += 1;
      sujo = false;
      mudouVista = true;
    }
    if (mudouVista) aoMudarVista();
    if (primeiroQuadro) {
      const avisar = primeiroQuadro;
      primeiroQuadro = null;
      avisar();
    }
  }

  redimensionar();
  const aoRedimensionar = () => {
    redimensionar();
    aoMudarVista();
  };
  window.addEventListener("resize", aoRedimensionar);
  // Contexto perdido (driver, memória, aba em segundo plano no celular): quem chamou cai para a planta.
  const aoPerder = () => aoPerderContexto();
  renderizador.domElement.addEventListener("webglcontextlost", aoPerder);

  /** Para o laço, tira os ouvintes e devolve à GPU tudo o que o mundo criou. */
  function destruir() {
    if (destruido) return;
    destruido = true;
    renderizador.setAnimationLoop(null);
    window.removeEventListener("resize", aoRedimensionar);
    renderizador.domElement.removeEventListener("webglcontextlost", aoPerder);
    limparDestaque();
    descartar(cena);
    ambiente.dispose();
    sol.shadow.map?.dispose();
    renderizador.dispose();
    renderizador.domElement.remove();
  }

  return {
    elemento: renderizador.domElement,
    destruir,
    /** Começa a desenhar; `aoPrimeiro` é chamado depois do primeiro quadro. */
    iniciar(aoPrimeiro) {
      primeiroQuadro = aoPrimeiro;
      renderizador.setAnimationLoop(quadro);
    },
    tela: () => tela,
    obterCamera: () => camera,
    definirCamera(nova) {
      camera = nova;
      viagem = null;
      sujo = true;
    },
    /** Leva a câmera até um ponto do chão [x, z], aos poucos (na hora com movimento reduzido). */
    irPara(ponto) {
      viagem = centralizar(camera, ponto).alvo;
    },
    reenquadrar() {
      medir();
      camera = criarCamera(tela);
      sujo = true;
    },
    projetar: (ponto) => projetarNaTela(camera, ponto, tela),
    tocar,
    destacar,
    mostrarInterior(sim) {
      interiorPedido = sim;
    },
    opacidadeDoTelhado: () => opacidadeTelhado,
    /** Quantos quadros foram desenhados e quantos tiveram o telhado no meio da troca (para os testes). */
    quadros: () => ({ desenhados: quadrosDesenhados, transicao: quadrosDeTransicao }),
    /** Onde está o anel do destaque (para os testes). */
    anel: () => ({ x: anel.position.x, z: anel.position.z, visivel: anel.visible }),
    definirNiveis,
    usarModelos,
    fonteDe: (id) => grupos.get(id)?.userData.fonte ?? "forma-simples",
    redesenhar() {
      sujo = true;
    },
  };
}
