// Mundo 1, critérios 10 e 11 (câmera): limites, enquadramento com a casa na
// tela, arrastar no sentido do dedo, inércia só sem movimento reduzido.
import { describe, expect, it } from "vitest";
import {
  LIMITES,
  arrastar,
  criarCamera,
  interiorVisivel,
  passo,
  posicaoDaCamera,
  projetarNaTela,
  soltar,
  aproximar,
  zoom,
} from "../regras/camera.js";
import { ENCAIXE_DA_CASA } from "../regras/encaixes.js";

const TELAS = [
  { nome: "computador", largura: 1280, altura: 720 },
  { nome: "computador grande", largura: 1920, altura: 1080 },
  { nome: "celular 360", largura: 360, altura: 640 },
  { nome: "celular 390", largura: 390, altura: 844 },
  { nome: "celular 430", largura: 430, altura: 932 },
];

function cantosDaCasa() {
  const [x, , z] = ENCAIXE_DA_CASA.pos;
  const [lx, , lz] = ENCAIXE_DA_CASA.tamanho;
  const cantos = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, 2.7 + 1.49]) cantos.push([x + (sx * lx) / 2, y, z + (sz * lz) / 2]);
  return cantos;
}

describe("enquadramento", () => {
  it.each(TELAS)("$nome: a casa inteira aparece abaixo da barra do topo", (tela) => {
    const camera = criarCamera(tela);
    for (const ponto of cantosDaCasa()) {
      const { x, y } = projetarNaTela(camera, ponto, tela);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(tela.largura);
      expect(y).toBeGreaterThan(tela.reservaTopo ?? 90);
      expect(y).toBeLessThan(tela.altura - 70);
    }
  });

  it("a câmera fica do lado +x +z, alta, a 45 graus", () => {
    const camera = criarCamera({ largura: 1280, altura: 720 });
    const [x, y, z] = posicaoDaCamera(camera);
    const [ax, , az] = [camera.alvo[0], 0, camera.alvo[1]];
    expect(x - ax).toBeCloseTo(z - az, 6);
    expect(y).toBeCloseTo(Math.hypot(x - ax, z - az), 6);
  });
});

describe("limites", () => {
  it("arrastar muito longe para no limite do alvo", () => {
    let camera = criarCamera({ largura: 1280, altura: 720 });
    for (let i = 0; i < 50; i++) camera = arrastar(camera, 400, 400, { largura: 1280, altura: 720 });
    expect(camera.alvo[0]).toBeGreaterThanOrEqual(LIMITES.x[0]);
    expect(camera.alvo[0]).toBeLessThanOrEqual(LIMITES.x[1]);
    expect(camera.alvo[1]).toBeGreaterThanOrEqual(LIMITES.z[0]);
    expect(camera.alvo[1]).toBeLessThanOrEqual(LIMITES.z[1]);
  });

  it("aproximar e afastar param nos limites da distância", () => {
    const camera = criarCamera({ largura: 1280, altura: 720 });
    expect(zoom(camera, 0.01).distancia).toBe(LIMITES.distancia[0]);
    expect(zoom(camera, 100).distancia).toBe(LIMITES.distancia[1]);
  });

  it("arrastar leva o ponto sob o dedo junto com o dedo", () => {
    const tela = { largura: 1280, altura: 720 };
    const camera = criarCamera(tela);
    const ponto = [camera.alvo[0], 0, camera.alvo[1]];
    const antes = projetarNaTela(camera, ponto, tela);
    const direita = projetarNaTela(arrastar(camera, 50, 0, tela), ponto, tela);
    expect(direita.x - antes.x).toBeCloseTo(50, 3);
    expect(direita.y - antes.y).toBeCloseTo(0, 3);
    const baixo = projetarNaTela(arrastar(camera, 0, 30, tela), ponto, tela);
    expect(baixo.y - antes.y).toBeCloseTo(30, 3);
    expect(baixo.x - antes.x).toBeCloseTo(0, 3);
  });
});

describe("inércia e movimento reduzido", () => {
  it("sem a preferência, a câmera segue um pouco depois de soltar e para", () => {
    let camera = soltar(criarCamera({ largura: 1280, altura: 720 }), [0.01, 0], { reduzido: false });
    const inicio = camera.alvo[0];
    camera = passo(camera, 16);
    expect(camera.alvo[0]).not.toBe(inicio);
    for (let i = 0; i < 200; i++) camera = passo(camera, 16);
    expect(camera.velocidade).toEqual([0, 0]);
  });

  it("com movimento reduzido, para na hora", () => {
    const camera = soltar(criarCamera({ largura: 1280, altura: 720 }), [0.01, 0], { reduzido: true });
    expect(camera.velocidade).toEqual([0, 0]);
    expect(passo(camera, 16)).toBe(camera);
  });

  it("aproximar um valor: com movimento reduzido, chega na hora", () => {
    expect(aproximar(1, 0, 16, { reduzido: true })).toBe(0);
    const meio = aproximar(1, 0, 16, { reduzido: false });
    expect(meio).toBeGreaterThan(0);
    expect(meio).toBeLessThan(1);
  });
});

describe("interior visível", () => {
  it("o telhado some de perto ou com um objeto de dentro em foco", () => {
    const camera = criarCamera({ largura: 1280, altura: 720 });
    expect(interiorVisivel(camera, { focoInterior: false })).toBe(true);
    const longe = zoom(camera, 1.6);
    expect(interiorVisivel(longe, { focoInterior: false })).toBe(false);
    expect(interiorVisivel(longe, { focoInterior: true })).toBe(true);
  });
});
