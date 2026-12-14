// Revisão do PR #24, achados 1, 7 e 8: a fila inicial contra a troca de nível,
// o cache que solta o arquivo que nenhum encaixe usa, a falha lembrada durante
// a carga e o destruir que cancela a fila. A montagem roda no Node com os
// grupos de verdade (sem renderizador) e GLB mínimos, com a rede segurada.
import { describe, expect, it, vi } from "vitest";
import { criarGlb } from "../../compartilhado/visual/testes/glb_minimo.js";
import { criarEncaixe } from "../cena/formas.js";
import { criarMontador } from "../cena/modelos.js";
import { criarCedente, criarMontagem } from "../cena/montagem.js";
import { ENCAIXES, MODELOS_DO_JOGO } from "../regras/encaixes.js";
import { ALVOS_COM_NIVEL } from "../regras/objetos.js";

const glbFalso = () => {
  const bytes = criarGlb({ triangulos: 2 });
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
};
const NIVEIS_INICIAIS = Object.fromEntries(ALVOS_COM_NIVEL.map((alvo) => [alvo, 1]));
const esperar = () => new Promise((pronto) => setTimeout(pronto, 0));

/**
 * Rede segurada: cada pedido espera `liberar()`; os arquivos de `segurar`
 * esperam também `liberarSegurados()` (rede lenta para eles); `falhar` diz os
 * arquivos que dão erro.
 */
function redeSegurada({ falhar = () => false, segurar = new Set() } = {}) {
  const pedidos = [];
  let abrir;
  let abrirSegurados;
  const portao = new Promise((pronto) => (abrir = pronto));
  const portaoDosSegurados = new Promise((pronto) => (abrirSegurados = pronto));
  const buscar = vi.fn(async (arquivo) => {
    pedidos.push(arquivo);
    await portao;
    if (segurar.has(arquivo)) await portaoDosSegurados;
    if (falhar(arquivo)) throw new Error(`${arquivo}: HTTP 404`);
    return glbFalso();
  });
  return { buscar, pedidos, liberar: () => abrir(), liberarSegurados: () => abrirSegurados() };
}

function montar(rede) {
  const grupos = new Map(ENCAIXES.map((e) => [e.id, criarEncaixe(e, e.nivel)]));
  const montagem = criarMontagem({ encaixes: ENCAIXES, grupos });
  const montador = criarMontador({ disponiveis: MODELOS_DO_JOGO, buscar: rede.buscar });
  montagem.definirNiveis(NIVEIS_INICIAIS);
  return { grupos, montagem, montador };
}

describe("fila inicial contra a troca de nível (achado 1)", () => {
  it("melhorar a geladeira durante a carga deixa o arquivo do nível novo, sem pedir o antigo", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    // O arquivo novo demora: a fila passa pela geladeira com o pedido dele ainda no ar.
    const rede = redeSegurada({ segurar: new Set(["geladeira-n2.glb"]) });
    const { grupos, montagem, montador } = montar(rede);
    const carga = montagem.usarModelos(montador);
    await esperar();
    // A fila ainda não chegou na geladeira: só os primeiros 4 da casa estão no ar.
    expect(rede.pedidos).toHaveLength(4);
    expect(rede.pedidos).not.toContain("geladeira-n1.glb");
    const melhoria = montagem.definirNiveis({ ...NIVEIS_INICIAIS, "movel-geladeira": 2 });
    await esperar();
    expect(rede.pedidos).toContain("geladeira-n2.glb");
    rede.liberar();
    await carga;
    rede.liberarSegurados();
    await melhoria;
    expect(grupos.get("movel-geladeira").userData).toMatchObject({ nivel: 2, fonte: "geladeira-n2.glb" });
    expect(rede.pedidos).not.toContain("geladeira-n1.glb");
    aviso.mockRestore();
  }, 30_000);

  it("a troca de nível antes dos modelos ligarem também vale para a fila", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const rede = redeSegurada();
    const { grupos, montagem, montador } = montar(rede);
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, "movel-fogao": 3 });
    rede.liberar();
    await montagem.usarModelos(montador);
    expect(grupos.get("movel-fogao").userData.fonte).toBe("fogao-n3.glb");
    expect(rede.pedidos).not.toContain("fogao-n1.glb");
    aviso.mockRestore();
  }, 30_000);
});

describe("falha lembrada durante a carga (achado 8)", () => {
  it("um arquivo que falha é pedido uma vez na carga inicial, e de novo só depois de uma troca de nível", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const rede = redeSegurada({ falhar: (arquivo) => arquivo === "cerca-n1.glb" });
    const { grupos, montagem, montador } = montar(rede);
    rede.liberar();
    await montagem.usarModelos(montador);
    const cercas = ENCAIXES.filter((e) => e.id.startsWith("cerca-") && e.peca === "cerca-n1.glb");
    expect(cercas.length).toBeGreaterThan(10);
    expect(rede.pedidos.filter((a) => a === "cerca-n1.glb")).toHaveLength(1);
    expect(new Set(rede.pedidos).size).toBe(rede.pedidos.length);
    for (const e of cercas) expect(grupos.get(e.id).userData.fonte).toBe("forma-simples");
    // Na troca de nível, a falha é esquecida: o arquivo volta a ser pedido quando alguém precisa dele.
    const [a, b] = cercas;
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, [a.id]: 2 });
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, [a.id]: 2, [b.id]: 2 });
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, [a.id]: 2 });
    expect(rede.pedidos.filter((x) => x === "cerca-n1.glb")).toHaveLength(2);
    aviso.mockRestore();
  }, 30_000);
});

describe("cache solto quando ninguém usa (achado 7)", () => {
  it("ao subir de nível, o arquivo antigo sai do cache (e a geometria da GPU) só quando nenhum encaixe o usa", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const rede = redeSegurada();
    const { grupos, montagem, montador } = montar(rede);
    rede.liberar();
    await montagem.usarModelos(montador);
    const fogao = grupos.get("movel-fogao");
    const geometria = fogao.getObjectByName("modelo").getObjectByProperty("isMesh", true).geometry;
    const descartada = vi.fn();
    geometria.addEventListener("dispose", descartada);
    expect(montador.emCache()).toContain("fogao-n1.glb");
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, "movel-fogao": 2 });
    expect(montador.emCache()).not.toContain("fogao-n1.glb");
    expect(montador.emCache()).toContain("fogao-n2.glb");
    expect(descartada).toHaveBeenCalled();

    // A cerca n1 é de muitos módulos: subir um não solta o arquivo; subir todos solta.
    const cercas = ENCAIXES.filter((e) => e.peca === "cerca-n1.glb").map((e) => e.id);
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, "movel-fogao": 2, [cercas[0]]: 2 });
    expect(montador.emCache()).toContain("cerca-n1.glb");
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, "movel-fogao": 2, ...Object.fromEntries(cercas.map((id) => [id, 2])) });
    expect(montador.emCache()).not.toContain("cerca-n1.glb");
    aviso.mockRestore();
  }, 30_000);

  it("destruir descarta o cache e cancela a fila: nada mais é pedido nem montado", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const rede = redeSegurada();
    const { grupos, montagem, montador } = montar(rede);
    const carga = montagem.usarModelos(montador);
    await esperar();
    expect(rede.pedidos).toHaveLength(4);
    montagem.destruir();
    rede.liberar();
    await carga;
    expect(rede.pedidos).toHaveLength(4);
    expect(montador.emCache()).toEqual([]);
    expect([...grupos.values()].every((g) => g.userData.fonte === "forma-simples")).toBe(true);
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, "movel-fogao": 2 });
    expect(rede.pedidos).toHaveLength(4);
    aviso.mockRestore();
  }, 30_000);
});

describe("micro-ondas só depois de comprado", () => {
  it("começa escondido e aparece quando o movel-micro-ondas ganha o nível 1 (o bem comprado)", async () => {
    const rede = redeSegurada();
    const { grupos, montagem } = montar(rede);
    const micro = grupos.get("movel-micro-ondas");
    expect(micro.visible).toBe(false);
    expect(grupos.get("movel-geladeira").visible).toBe(true);
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, "movel-micro-ondas": 1 });
    expect(micro.visible).toBe(true);
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS });
    expect(micro.visible).toBe(false);
  });
});

describe("micro-ondas baixado só depois de comprado", () => {
  it("a carga inicial não pede micro-ondas.glb; o nível 1 pede e monta", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const rede = redeSegurada();
    const { grupos, montagem, montador } = montar(rede);
    rede.liberar();
    await montagem.usarModelos(montador);
    expect(rede.pedidos).not.toContain("micro-ondas.glb");
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, "movel-micro-ondas": 0 });
    expect(rede.pedidos).not.toContain("micro-ondas.glb");
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, "movel-micro-ondas": 1 });
    expect(rede.pedidos).toContain("micro-ondas.glb");
    expect(grupos.get("movel-micro-ondas").userData).toMatchObject({ nivel: 1, fonte: "micro-ondas.glb" });
    aviso.mockRestore();
  }, 30_000);
});

describe("ceder a vez à página (revisão do PR #45, achado 3)", () => {
  it("sem scheduler.yield, cede por um canal de mensagem (sem esperar quadro), só depois de 8 ms de trabalho", async () => {
    let agora = 0;
    const enviados = [];
    const canal = () => ({ enviar: (pronto) => enviados.push(pronto) });
    const ceder = criarCedente({ agora: () => agora, yieldNativo: null, canal });
    // Antes de 8 ms de trabalho, não cede.
    agora = 5;
    expect(ceder()).toBeUndefined();
    agora = 9;
    const espera = ceder();
    expect(enviados).toHaveLength(1);
    enviados[0]();
    await espera;
    // Logo depois de ceder, conta de novo do zero.
    agora = 12;
    expect(ceder()).toBeUndefined();
  });

  it("com scheduler.yield, usa ele depois dos 8 ms", async () => {
    let agora = 0;
    const yieldNativo = vi.fn(() => Promise.resolve());
    const ceder = criarCedente({ agora: () => agora, yieldNativo, canal: null });
    agora = 10;
    await ceder();
    expect(yieldNativo).toHaveBeenCalledTimes(1);
  });

  it("sem canal nem scheduler.yield (Node), cede com setTimeout 0", async () => {
    let agora = 0;
    const ceder = criarCedente({ agora: () => agora, yieldNativo: null, canal: null });
    agora = 100;
    await expect(ceder()).resolves.toBeUndefined();
  });
});

describe("troca de nível pede o quadro na hora (revisão do PR #45, achado 5)", () => {
  it("aoRemontar diz se a remontagem veio da fila de carga ou de uma troca de nível", async () => {
    const rede = redeSegurada();
    const grupos = new Map(ENCAIXES.map((e) => [e.id, criarEncaixe(e, e.nivel)]));
    const chamadas = [];
    const montagem = criarMontagem({ encaixes: ENCAIXES, grupos, aoRemontar: (id, { daFila }) => chamadas.push([id, daFila]) });
    montagem.definirNiveis(NIVEIS_INICIAIS);
    await montagem.definirNiveis({ ...NIVEIS_INICIAIS, "movel-mesa": 2 });
    expect(chamadas).toContainEqual(["movel-mesa", false]);
    void rede;
  });
});
