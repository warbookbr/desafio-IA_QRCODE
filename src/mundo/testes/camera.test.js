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
  reajustar,
  viajar,
  zoom,
} from "../regras/camera.js";
import { ENCAIXE_DA_CASA, encaixePorId } from "../regras/encaixes.js";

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

// O que a barra e o botão ocupam de verdade (medido no Chromium): a barra em
// duas linhas termina em 126,5 px no celular; o botão começa 74 px acima do pé.
const MEDIDA = (tela) => (tela.largura <= 760 ? { topo: 127, base: 84 } : { topo: 76, base: 84 });

/** Caixa na tela (px) dos oito cantos da caixa de um encaixe. */
function caixaNaTela(camera, encaixe, tela) {
  const giro = (encaixe.rotY * Math.PI) / 180;
  const [lx, ly, lz] = encaixe.tamanho;
  const mx = (Math.abs(Math.cos(giro)) * lx + Math.abs(Math.sin(giro)) * lz) / 2;
  const mz = (Math.abs(Math.sin(giro)) * lx + Math.abs(Math.cos(giro)) * lz) / 2;
  const pontos = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, ly]) pontos.push(projetarNaTela(camera, [encaixe.pos[0] + sx * mx, encaixe.pos[1] + y, encaixe.pos[2] + sz * mz], tela));
  const xs = pontos.map((p) => p.x);
  const ys = pontos.map((p) => p.y);
  return { esquerda: Math.min(...xs), direita: Math.max(...xs), topo: Math.min(...ys), base: Math.max(...ys) };
}

/** O alvo de toque em volta da caixa: pelo menos 44 por 44 px, centrado nela. */
function alvoDeToque({ esquerda, direita, topo, base }) {
  const [cx, cy] = [(esquerda + direita) / 2, (topo + base) / 2];
  const [w, h] = [Math.max(44, direita - esquerda), Math.max(44, base - topo)];
  return { esquerda: cx - w / 2, direita: cx + w / 2, topo: cy - h / 2, base: cy + h / 2 };
}

describe("enquadramento", () => {
  it.each(TELAS)("$nome: a casa inteira aparece entre a barra medida e o botão", (tela) => {
    const reserva = MEDIDA(tela);
    const camera = criarCamera({ ...tela, reserva });
    for (const ponto of cantosDaCasa()) {
      const { x, y } = projetarNaTela(camera, ponto, tela);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(tela.largura);
      expect(y).toBeGreaterThan(reserva.topo);
      expect(y).toBeLessThan(tela.altura - reserva.base);
    }
  });

  // Revisão do PR #24, achado 2: a placa À VENDA (decisão 003 G, sempre visível)
  // aparece inteira no enquadramento inicial, com o alvo de toque de 44 px fora
  // do canto do botão "Avançar semana" e dentro da tela.
  it.each(TELAS)("$nome: a placa À VENDA e o alvo de 44 px dela ficam na tela, abaixo da barra e fora do canto do botão", (tela) => {
    const canto = { x: tela.largura - (tela.largura <= 760 ? 224 : 240), y: tela.altura - 77 };
    const reserva = { ...MEDIDA(tela), canto };
    const camera = criarCamera({ ...tela, reserva });
    const caixa = caixaNaTela(camera, encaixePorId("placa-a-venda"), tela);
    const alvo = alvoDeToque(caixa);
    expect(alvo.esquerda).toBeGreaterThanOrEqual(0);
    expect(alvo.direita).toBeLessThanOrEqual(tela.largura);
    expect(alvo.topo).toBeGreaterThanOrEqual(reserva.topo);
    expect(alvo.base).toBeLessThanOrEqual(tela.altura);
    const noCanto = alvo.direita > canto.x && alvo.base > canto.y;
    expect(noCanto, JSON.stringify({ alvo, canto })).toBe(false);
    // A casa continua inteira entre a barra e o botão.
    for (const ponto of cantosDaCasa()) {
      const { y } = projetarNaTela(camera, ponto, tela);
      expect(y).toBeGreaterThan(reserva.topo);
      expect(y).toBeLessThan(tela.altura - reserva.base);
    }
  });

  it.each(TELAS)("$nome: se a barra crescer, a casa desce junto e continua abaixo dela", (tela) => {
    const reserva = { topo: MEDIDA(tela).topo + 150, base: 84 };
    const camera = criarCamera({ ...tela, reserva });
    const ys = cantosDaCasa().map((p) => projetarNaTela(camera, p, tela).y);
    expect(Math.min(...ys)).toBeGreaterThan(reserva.topo);
    expect(Math.max(...ys)).toBeLessThan(tela.altura - reserva.base);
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

describe("redimensionar a janela", () => {
  it("mantém o alvo e a distância; só troca a distância de referência", () => {
    const tela = { largura: 390, altura: 844 };
    let camera = criarCamera(tela);
    camera = zoom(arrastar(camera, 40, -30, tela), 0.8);
    const menor = { largura: 390, altura: 788 };
    const depois = reajustar(camera, menor);
    expect(depois.alvo).toEqual(camera.alvo);
    expect(depois.distancia).toBe(camera.distancia);
    expect(depois.distanciaBase).toBeCloseTo(criarCamera(menor).distanciaBase, 6);
  });

  it("sem câmera ainda, enquadra do zero", () => {
    const tela = { largura: 1280, altura: 720 };
    expect(reajustar(null, tela)).toEqual(criarCamera(tela));
  });
});

describe("ir até um objeto", () => {
  it("anda aos poucos até o destino e chega", () => {
    let camera = criarCamera({ largura: 1280, altura: 720 });
    const destino = [camera.alvo[0] + 10, camera.alvo[1] - 6];
    const primeiro = viajar(camera, destino, 16, { reduzido: false });
    const andou = Math.hypot(primeiro.alvo[0] - camera.alvo[0], primeiro.alvo[1] - camera.alvo[1]);
    expect(andou).toBeGreaterThan(0);
    expect(andou).toBeLessThan(Math.hypot(10, 6));
    camera = primeiro;
    for (let i = 0; i < 120; i++) camera = viajar(camera, destino, 16, { reduzido: false });
    expect(camera.alvo).toEqual(destino);
    expect(viajar(camera, destino, 16, { reduzido: false })).toBe(camera);
  });

  it("com movimento reduzido, chega na hora", () => {
    const camera = criarCamera({ largura: 1280, altura: 720 });
    const destino = [camera.alvo[0] - 4, camera.alvo[1] + 3];
    expect(viajar(camera, destino, 16, { reduzido: true }).alvo).toEqual(destino);
  });
});

describe("vista de rua e de casa (mundo 2a.2, critério 1)", async () => {
  const { alternarVista, destinoDaVista, irParaVista, vistaDaCamera } = await import("../regras/camera.js");

  // Revisão do PR #43, achado 1: em tela deitada a distância da rua bate no limite antes da folga do interior.
  const DEITADAS = [
    { nome: "celular deitado 568", largura: 568, altura: 320 },
    { nome: "celular deitado 640", largura: 640, altura: 360, reserva: { topo: 80, base: 100 } },
    { nome: "celular deitado 667", largura: 667, altura: 375, reserva: { topo: 80, base: 100 } },
    { nome: "celular deitado 740", largura: 740, altura: 360, reserva: { topo: 80, base: 100 } },
  ];
  it.each([...TELAS, ...DEITADAS])("em $nome, a câmera começa na vista da casa (interior à mostra) e a da rua mostra o telhado, mais longe", (tela) => {
    const casa = criarCamera(tela);
    expect(vistaDaCamera(casa)).toBe("casa");
    expect(interiorVisivel(casa, { focoInterior: false })).toBe(true);
    const rua = irParaVista(casa, destinoDaVista(casa, "rua"), 16, { reduzido: true });
    expect(vistaDaCamera(rua)).toBe("rua");
    expect(interiorVisivel(rua, { focoInterior: false })).toBe(false);
    expect(rua.distancia).toBeGreaterThan(casa.distancia);
    expect(alternarVista(rua).vista).toBe("casa");
    expect(rua.distancia).toBeLessThanOrEqual(LIMITES.distancia[1]);
    // A casa inteira, com o telhado, continua na tela.
    for (const p of cantosDaCasa()) {
      const { x, y, atras } = projetarNaTela(rua, p, tela);
      expect(atras).toBe(false);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(tela.largura);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(tela.altura);
    }
  });

  it("alternar vai da casa para a rua e volta para o enquadramento da casa, mesmo depois de arrastar", () => {
    const tela = TELAS[0];
    const casa = criarCamera(tela);
    const arrastada = arrastar(casa, 200, 80, tela);
    const destinoRua = alternarVista(arrastada);
    expect(destinoRua.vista).toBe("rua");
    const rua = irParaVista(arrastada, destinoRua, 16, { reduzido: true });
    const destinoCasa = alternarVista(rua);
    expect(destinoCasa.vista).toBe("casa");
    const deVolta = irParaVista(rua, destinoCasa, 16, { reduzido: true });
    expect(deVolta.alvo).toEqual(casa.alvo);
    expect(deVolta.distancia).toBeCloseTo(casa.distancia, 6);
  });

  it("sem movimento reduzido, a troca anda aos poucos; com ele, é um corte num quadro só", () => {
    const casa = criarCamera(TELAS[0]);
    const destino = destinoDaVista(casa, "rua");
    const umQuadro = irParaVista(casa, destino, 16, { reduzido: false });
    expect(umQuadro.distancia).toBeGreaterThan(casa.distancia);
    expect(umQuadro.distancia).toBeLessThan(destino.distancia);
    expect(irParaVista(casa, destino, 16, { reduzido: true }).distancia).toBe(destino.distancia);
    let c = casa;
    for (let i = 0; i < 200 && c !== irParaVista(c, destino, 16, { reduzido: false }); i++) c = irParaVista(c, destino, 16, { reduzido: false });
    expect(c.distancia).toBe(destino.distancia);
    // Já no destino, devolve a mesma câmera (o mundo para de redesenhar).
    expect(irParaVista(c, destino, 16, { reduzido: false })).toBe(c);
  });

  it("reajustar ao mudar o tamanho da tela atualiza o enquadramento da casa", () => {
    const antes = criarCamera(TELAS[0]);
    const depois = reajustar(antes, TELAS[2]);
    expect(depois.alvoBase).toEqual(criarCamera(TELAS[2]).alvoBase);
  });
});
