// Câmera do mundo, pura: alta e inclinada (elevação e azimute de 45°, como na
// cena de referência), sem girar. Guarda o alvo no chão (x, z), a distância e a
// velocidade da inércia. Enquadra pela proporção da tela, com a casa como foco,
// e mantém o alvo e a distância dentro dos limites.
import { CAMERA_REFERENCIA, ENCAIXE_DA_CASA, encaixePorId } from "./encaixes.js";

const GRAU = Math.PI / 180;
export const ELEVACAO = CAMERA_REFERENCIA.elevacao_graus * GRAU;
export const AZIMUTE = CAMERA_REFERENCIA.azimute_graus * GRAU;
export const CAMPO_VERTICAL = CAMERA_REFERENCIA.fov_graus;
const TAN_V = Math.tan((CAMPO_VERTICAL * GRAU) / 2);

export const LIMITES = Object.freeze({
  x: Object.freeze([-26, 46]),
  z: Object.freeze([-18, 12]),
  distancia: Object.freeze([12, 110]),
});

/**
 * Espaço da tela tomado pela interface (px) quando ninguém mediu: a barra em
 * cima, o botão embaixo. O mundo passa a medida real em `tela.reserva`, que
 * pode trazer também `canto` ({ x, y }: onde começa o botão "Avançar semana",
 * no canto de baixo à direita).
 */
export const RESERVA = Object.freeze({ topo: 96, base: 84, lado: 12 });
// Alvo de toque mínimo (px) e a folga dele até a borda e o botão.
export const ALVO_MINIMO = 44;
const FOLGA_DO_ALVO = 6;
// Telhado volta quando a câmera se afasta mais que isto da distância enquadrada.
const FOLGA_DO_INTERIOR = 1.25;
const INERCIA_MS = 140;
const SUAVE_MS = 90;

const [SEN_E, COS_E, SEN_A, COS_A] = [Math.sin(ELEVACAO), Math.cos(ELEVACAO), Math.sin(AZIMUTE), Math.cos(AZIMUTE)];
const PARA_CAMERA = [COS_E * SEN_A, SEN_E, COS_E * COS_A];
const FRENTE = PARA_CAMERA.map((v) => -v);
const DIREITA = [COS_A, 0, -SEN_A];
const CIMA = [-SEN_A * SEN_E, COS_E, -COS_A * SEN_E];

const limitar = (valor, [minimo, maximo]) => Math.min(maximo, Math.max(minimo, valor));
const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function congelar(camera) {
  return Object.freeze({
    ...camera,
    alvo: Object.freeze([limitar(camera.alvo[0], LIMITES.x), limitar(camera.alvo[1], LIMITES.z)]),
    distancia: limitar(camera.distancia, LIMITES.distancia),
    velocidade: Object.freeze([...camera.velocidade]),
  });
}

/** Posição da câmera no mundo. */
export function posicaoDaCamera(camera) {
  return [camera.alvo[0] + camera.distancia * PARA_CAMERA[0], camera.distancia * PARA_CAMERA[1], camera.alvo[1] + camera.distancia * PARA_CAMERA[2]];
}

/** Projeta um ponto do mundo na tela (px), como a PerspectiveCamera do Three.js. */
export function projetarNaTela(camera, [x, y, z], { largura, altura }) {
  const posicao = posicaoDaCamera(camera);
  const relativo = [x - posicao[0], y - posicao[1], z - posicao[2]];
  const profundidade = ponto(relativo, FRENTE);
  const tanH = TAN_V * (largura / altura);
  return {
    x: ((ponto(relativo, DIREITA) / (profundidade * tanH) + 1) / 2) * largura,
    y: ((1 - ponto(relativo, CIMA) / (profundidade * TAN_V)) / 2) * altura,
    atras: profundidade <= 0,
  };
}

/** Onde um ponto da tela (px) encontra o chão (y = 0), ou null se olha para o céu. */
export function pontoNoChao(camera, { x, y }, { largura, altura }) {
  const tanH = TAN_V * (largura / altura);
  const nx = (x / largura) * 2 - 1;
  const ny = 1 - (y / altura) * 2;
  const raio = [0, 1, 2].map((i) => FRENTE[i] + nx * tanH * DIREITA[i] + ny * TAN_V * CIMA[i]);
  if (raio[1] >= 0) return null;
  const origem = posicaoDaCamera(camera);
  const t = -origem[1] / raio[1];
  return [origem[0] + t * raio[0], origem[2] + t * raio[2]];
}

/**
 * Arrasta o mundo junto com o dedo: o ponto do chão sob `de` (px, padrão o
 * centro da tela) vai para baixo de `de + (dx, dy)`.
 */
export function arrastar(camera, dx, dy, tela, de = { x: tela.largura / 2, y: tela.altura / 2 }) {
  const antes = pontoNoChao(camera, de, tela);
  const depois = pontoNoChao(camera, { x: de.x + dx, y: de.y + dy }, tela);
  if (!antes || !depois) return camera;
  return congelar({ ...camera, alvo: [camera.alvo[0] + antes[0] - depois[0], camera.alvo[1] + antes[1] - depois[1]] });
}

/** Multiplica a distância (menor que 1 aproxima), dentro dos limites. */
export const zoom = (camera, fator) => {
  const distancia = limitar(camera.distancia * fator, LIMITES.distancia);
  // A pinça e a roda também trocam a vista guardada: passou da folga, é a rua; voltou para perto, é a casa.
  const vista = camera.distanciaBase === undefined ? camera.vista : distancia <= camera.distanciaBase * FOLGA_DO_INTERIOR ? "casa" : "rua";
  return congelar({ ...camera, distancia, vista });
};

/** Move o alvo para um ponto do chão. */
export const centralizar = (camera, [x, z]) => congelar({ ...camera, alvo: [x, z], velocidade: [0, 0] });

/** Ao soltar o dedo: guarda a velocidade (m/ms no chão), ou zera com movimento reduzido. */
export function soltar(camera, velocidade, { reduzido }) {
  return congelar({ ...camera, velocidade: reduzido ? [0, 0] : velocidade });
}

/** Um quadro de inércia: anda e freia. Parada, devolve a mesma câmera. */
export function passo(camera, dtMs) {
  const [vx, vz] = camera.velocidade;
  if (vx === 0 && vz === 0) return camera;
  const freio = Math.exp(-dtMs / INERCIA_MS);
  const parar = Math.hypot(vx, vz) * freio < 1e-5;
  return congelar({
    ...camera,
    alvo: [camera.alvo[0] + vx * dtMs, camera.alvo[1] + vz * dtMs],
    velocidade: parar ? [0, 0] : [vx * freio, vz * freio],
  });
}

/** Aproxima um valor do alvo em um quadro; com movimento reduzido, chega na hora. */
export function aproximar(atual, alvo, dtMs, { reduzido }) {
  if (reduzido || Math.abs(alvo - atual) < 0.005) return alvo;
  return atual + (alvo - atual) * (1 - Math.exp(-dtMs / SUAVE_MS));
}

/** O interior aparece (telhado e fachada somem) de perto ou com um objeto de dentro em foco. */
export function interiorVisivel(camera, { focoInterior }) {
  if (focoInterior) return true;
  if (camera.vista === "rua") return false;
  return camera.distancia <= camera.distanciaBase * FOLGA_DO_INTERIOR;
}

// Peças que o enquadramento do computador mostra inteiras; no celular, só a casa.
const FOCO_PAISAGEM = ["casa", "carro", "portao", "portao-carro", "arbusto-1", "arbusto-2"];

const VIZINHAS_DOS_LADOS = ["vizinha-chique-1", "vizinha-chique-2"];
const PEDACO_DA_VIZINHA = 2.5;

function cantos(encaixe, folga = 0, alturaExtra = 0) {
  const giro = (encaixe.rotY * Math.PI) / 180;
  const [lx, ly, lz] = encaixe.tamanho;
  const meiaX = (Math.abs(Math.cos(giro)) * lx + Math.abs(Math.sin(giro)) * lz) / 2 + folga;
  const meiaZ = (Math.abs(Math.sin(giro)) * lx + Math.abs(Math.cos(giro)) * lz) / 2 + folga;
  const lista = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, ly + alturaExtra]) lista.push([encaixe.pos[0] + sx * meiaX, encaixe.pos[1] + y, encaixe.pos[2] + sz * meiaZ]);
  return lista;
}

function pontosDeFoco(retrato) {
  // A casa conta com o telhado (1,49 m acima das paredes).
  const casa = cantos(ENCAIXE_DA_CASA, retrato ? 0.6 : 0.3, 1.49);
  if (retrato) return { pontos: casa, alvo: [ENCAIXE_DA_CASA.pos[0], ENCAIXE_DA_CASA.pos[2]] };
  // No computador, aparece também um pedaço de cada vizinha chique, uma de cada lado.
  const vizinhas = VIZINHAS_DOS_LADOS.map(encaixePorId).flatMap((v) => {
    const borda = v.pos[0] - Math.sign(v.pos[0]) * (v.tamanho[0] / 2 - PEDACO_DA_VIZINHA);
    return [[borda, 0, v.pos[2]]];
  });
  const pontos = [...casa, ...FOCO_PAISAGEM.slice(1).flatMap((id) => cantos(encaixePorId(id))), ...vizinhas];
  // A casa fica no centro; as vizinhas aparecem em diagonal, uma de cada lado.
  const xs = vizinhas.map((p) => p[0]);
  // O alvo fica entre a casa e o meio das duas chiques: a casa perto do centro, uma chique de cada lado.
  return { pontos, alvo: [(ENCAIXE_DA_CASA.pos[0] + (Math.min(...xs) + Math.max(...xs)) / 2) / 2, ENCAIXE_DA_CASA.pos[2]], fixo: true };
}

function cabe(camera, pontos, tela, area) {
  return pontos.every((p) => {
    const { x, y, atras } = projetarNaTela(camera, p, tela);
    return !atras && x >= area.esquerda && x <= area.direita && y >= area.topo && y <= area.base;
  });
}

/**
 * Se o alvo de toque da placa À VENDA (a caixa dela na tela, com pelo menos
 * 44 por 44 px) fica inteiro na tela, abaixo da barra e fora do canto do
 * botão. Sem placa no terreno, vale sempre.
 */
function placaLivre(camera, tela, area, canto) {
  const placa = encaixePorId("placa-a-venda");
  if (!placa) return true;
  const pontos = cantos(placa).map((p) => projetarNaTela(camera, p, tela));
  if (pontos.some((p) => p.atras)) return false;
  const xs = pontos.map((p) => p.x);
  const ys = pontos.map((p) => p.y);
  const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const meiaL = Math.max(ALVO_MINIMO, Math.max(...xs) - Math.min(...xs)) / 2 + FOLGA_DO_ALVO;
  const meiaA = Math.max(ALVO_MINIMO, Math.max(...ys) - Math.min(...ys)) / 2 + FOLGA_DO_ALVO;
  const [esquerda, direita, topo, base] = [cx - meiaL, cx + meiaL, cy - meiaA, cy + meiaA];
  if (esquerda < 0 || direita > tela.largura || topo < area.topo || base > tela.altura) return false;
  return !(direita > canto.x && base > canto.y);
}

/**
 * Câmera inicial: a menor distância em que a área de foco cabe entre a barra e
 * o botão, centrada nesse espaço, com a placa À VENDA (e o alvo de toque dela)
 * na tela, fora do canto do botão de avançar.
 */
export function criarCamera(tela) {
  const retrato = tela.largura < tela.altura;
  const { pontos, alvo, fixo } = pontosDeFoco(retrato);
  const medidas = Object.entries(tela.reserva ?? {}).filter(([, valor]) => Number.isFinite(valor));
  const reserva = { ...RESERVA, ...Object.fromEntries(medidas) };
  const area = {
    esquerda: reserva.lado,
    direita: tela.largura - reserva.lado,
    // A barra baixa do computador (76 px) não aproxima a câmera: vale o padrão como mínimo.
    topo: Math.max(reserva.topo, RESERVA.topo),
    base: tela.altura - reserva.base,
  };
  // O canto do botão de avançar; sem medida, toda a faixa de baixo.
  const medido = tela.reserva?.canto;
  const canto = Number.isFinite(medido?.x) && Number.isFinite(medido?.y) ? medido : { x: 0, y: area.base };
  // No celular, o centro leva em conta a placa À VENDA também: a casa sobe um pouco em vez de a câmera se afastar.
  const placa = encaixePorId("placa-a-venda");
  const pontosDaPlaca = placa ? cantos(placa) : [];
  const enquadra = (c) => cabe(c, pontos, tela, area) && placaLivre(c, tela, area, canto);
  let camera = congelar({ alvo, distancia: LIMITES.distancia[1], velocidade: [0, 0], distanciaBase: LIMITES.distancia[1] });
  // No computador o alvo fica fixo (casa no meio, uma chique de cada lado), a
  // não ser que a barra medida tome mais que o padrão: aí o foco desce junto.
  const recentrar = !fixo || reserva.topo > RESERVA.topo;
  for (let volta = 0; volta < (recentrar ? 3 : 1); volta++) {
    let [perto, longe] = LIMITES.distancia;
    for (let i = 0; i < 40; i++) {
      const meio = (perto + longe) / 2;
      if (enquadra({ ...camera, distancia: meio })) longe = meio;
      else perto = meio;
    }
    camera = congelar({ ...camera, distancia: longe });
    // Centra o foco no espaço livre: desloca o alvo pela diferença, em px.
    const ys = [...pontos, ...pontosDaPlaca].map((p) => projetarNaTela(camera, p, tela).y);
    const desvio = (Math.min(...ys) + Math.max(...ys)) / 2 - (area.topo + area.base) / 2;
    if (recentrar) camera = arrastar(camera, 0, -desvio, tela);
  }
  let [perto, longe] = [LIMITES.distancia[0], camera.distancia * 1.2];
  for (let i = 0; i < 40; i++) {
    const meio = (perto + longe) / 2;
    if (enquadra({ ...camera, distancia: meio })) longe = meio;
    else perto = meio;
  }
  return congelar({ ...camera, distancia: longe * 1.02, distanciaBase: longe * 1.02, alvoBase: Object.freeze([...camera.alvo]), vista: "casa" });
}

/** Depois de mudar o tamanho da tela: mantém o alvo e a distância e só troca a distância de referência. */
export function reajustar(camera, tela) {
  const nova = criarCamera(tela);
  if (!camera) return nova;
  return congelar({ ...camera, distanciaBase: nova.distanciaBase, alvoBase: nova.alvoBase });
}

/**
 * Um quadro da viagem até um ponto do chão: o alvo se aproxima do destino com
 * a mesma suavização de `aproximar` (com movimento reduzido, chega na hora).
 * Já no destino, devolve a mesma câmera.
 */
export function viajar(camera, destino, dtMs, { reduzido }) {
  const [x, z] = camera.alvo;
  if (x === destino[0] && z === destino[1]) return camera;
  const perto = Math.hypot(destino[0] - x, destino[1] - z) < 0.01;
  const alvo = reduzido || perto ? destino : [aproximar(x, destino[0], dtMs, { reduzido }), aproximar(z, destino[1], dtMs, { reduzido })];
  return congelar({ ...camera, alvo, velocidade: [0, 0] });
}

// Vista da rua: a câmera se afasta do enquadramento da casa por este fator,
// passando da folga em que o interior aparece (o telhado e a fachada voltam).
const AFASTAMENTO_DA_RUA = 1.7;

/**
 * "casa" (de perto, o interior à mostra) ou "rua" (de longe, com o telhado, a
 * rua e os vizinhos). A vista fica guardada na câmera (revisão do PR #43,
 * achado 1): em tela deitada a rua bate no limite de distância antes da folga
 * do interior, e deduzir pela distância prendia o botão em "Ver a rua".
 */
export function vistaDaCamera(camera) {
  return camera.vista ?? (camera.distancia <= camera.distanciaBase * FOLGA_DO_INTERIOR ? "casa" : "rua");
}

/** O destino de uma vista: o alvo do enquadramento da casa e a distância dela, ou a da rua. */
export function destinoDaVista(camera, vista) {
  const alvo = camera.alvoBase ?? camera.alvo;
  const distancia = limitar(vista === "rua" ? camera.distanciaBase * AFASTAMENTO_DA_RUA : camera.distanciaBase, LIMITES.distancia);
  return Object.freeze({ vista, alvo: Object.freeze([...alvo]), distancia });
}

/** O destino da outra vista (o botão "Ver a rua" ou "Ver a casa" e o atalho V). */
export function alternarVista(camera) {
  return destinoDaVista(camera, vistaDaCamera(camera) === "casa" ? "rua" : "casa");
}

/**
 * Um quadro da troca de vista: o alvo e a distância se aproximam do destino
 * com a mesma suavização de `aproximar`; com movimento reduzido, é um corte.
 * Já no destino, devolve a mesma câmera.
 */
export function irParaVista(camera, destino, dtMs, { reduzido }) {
  const [x, z] = camera.alvo;
  if (x === destino.alvo[0] && z === destino.alvo[1] && camera.distancia === destino.distancia && camera.vista === destino.vista) return camera;
  const passo = (atual, alvo) => aproximar(atual, alvo, dtMs, { reduzido });
  const perto = Math.abs(camera.distancia - destino.distancia) < 0.01 && Math.hypot(destino.alvo[0] - x, destino.alvo[1] - z) < 0.01;
  if (reduzido || perto) return congelar({ ...camera, alvo: [...destino.alvo], distancia: destino.distancia, velocidade: [0, 0], vista: destino.vista });
  return congelar({ ...camera, vista: destino.vista, alvo: [passo(x, destino.alvo[0]), passo(z, destino.alvo[1])], distancia: passo(camera.distancia, destino.distancia), velocidade: [0, 0] });
}
