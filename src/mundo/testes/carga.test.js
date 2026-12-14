// Modelos 3D 2, critério 6 (carga aos poucos, só o nível em uso): a casa vem
// primeiro, o resto entra aos poucos com no máximo 4 pedidos ao mesmo tempo, e
// só os arquivos do nível de cada encaixe são pedidos.
import { describe, expect, it, vi } from "vitest";
import manifesto from "../../../public/modelos/manifesto.json" with { type: "json" };
import { criarGlb } from "../../compartilhado/visual/testes/glb_minimo.js";
import { criarEncaixe } from "../cena/formas.js";
import { criarCarregador, montarConteudo } from "../cena/modelos.js";
import { ehDaCasa, LIMITE_DE_PEDIDOS, montarAosPoucos, ordemDeCarga } from "../regras/carga.js";
import { arquivosDoManifesto, ENCAIXES, encaixePorId } from "../regras/encaixes.js";

const glbFalso = () => {
  const bytes = criarGlb({ triangulos: 2 });
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
};

describe("ordem de carga", () => {
  it("a casa (corpo, fachada, telhado, tampa, portas, janelas e móveis) vem antes de tudo", () => {
    const ordem = ordemDeCarga(ENCAIXES).map((e) => e.id);
    expect(ordem[0]).toBe("casa");
    expect(ordem).toHaveLength(ENCAIXES.length);
    const daCasa = ordem.filter((id) => ehDaCasa(encaixePorId(id)));
    expect(daCasa).toEqual(expect.arrayContaining(["fachada", "telhado", "casa-tampa-baixa", "casa-tampa-alta", "porta-entrada", "janela-3", "movel-sofa", "movel-geladeira"]));
    expect(ordem.slice(0, daCasa.length).sort()).toEqual([...daCasa].sort());
    expect(daCasa).not.toContain("carro");
  });

  it("depois da casa, o mais perto dela vem antes (o carro do pátio antes das vizinhas)", () => {
    const ordem = ordemDeCarga(ENCAIXES).map((e) => e.id);
    expect(ordem.indexOf("carro")).toBeLessThan(ordem.indexOf("vizinha-chique-1"));
    expect(ordem.indexOf("caminho")).toBeLessThan(ordem.indexOf("vizinha-simples"));
  });
});

describe("montar aos poucos", () => {
  it("no máximo 4 pedidos ao mesmo tempo, todos terminam e começam na ordem", async () => {
    expect(LIMITE_DE_PEDIDOS).toBe(4);
    let abertos = 0;
    let maximo = 0;
    const comecados = [];
    const tarefa = async (item) => {
      comecados.push(item);
      abertos += 1;
      maximo = Math.max(maximo, abertos);
      await new Promise((r) => setTimeout(r, 1));
      abertos -= 1;
      return item;
    };
    const itens = Array.from({ length: 13 }, (_, i) => i);
    const feitos = await montarAosPoucos(itens, tarefa);
    expect(maximo).toBe(4);
    expect(comecados).toEqual(itens);
    expect(feitos).toEqual(itens);
  });

  it("com parar() verdadeiro, nenhuma tarefa nova começa (as que já começaram terminam)", async () => {
    let parado = false;
    const comecados = [];
    const feitos = await montarAosPoucos(
      Array.from({ length: 10 }, (_, i) => i),
      async (item) => {
        comecados.push(item);
        if (item === 1) parado = true;
        await new Promise((r) => setTimeout(r, 1));
        return item;
      },
      { parar: () => parado },
    );
    // O item 1 pede para parar ao começar: os trabalhadores seguintes já não pegam nada.
    expect(comecados).toEqual([0, 1]);
    expect(feitos).toEqual([0, 1, ...new Array(8).fill(null)]);
  });

  it("uma tarefa que falha não para as outras", async () => {
    const feitos = await montarAosPoucos([1, 2, 3], async (n) => {
      if (n === 2) throw new Error("falhou");
      return n;
    });
    expect(feitos).toEqual([1, null, 3]);
  });

  it("na cena n1, só arquivos de nível 1 (ou sem nível) são pedidos, o da casa primeiro, cada um uma vez", async () => {
    const buscar = vi.fn(async () => glbFalso());
    const carregar = criarCarregador(buscar);
    const disponiveis = arquivosDoManifesto(manifesto);
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    await montarAosPoucos(ordemDeCarga(ENCAIXES), (e) => montarConteudo(criarEncaixe(e, e.nivel), e, e.nivel, { disponiveis, carregar }));
    const pedidos = buscar.mock.calls.map(([arquivo]) => arquivo);
    expect(pedidos[0]).toBe("casa-jogador-n1.glb");
    expect(new Set(pedidos).size).toBe(pedidos.length);
    for (const arquivo of pedidos) expect(arquivo).not.toMatch(/-n[23]\.glb$/);
    expect(pedidos).toEqual(expect.arrayContaining(["sofa-n1.glb", "carro-n1.glb", "cerca-n1.glb"]));

    // Subir um encaixe para o nível 2 pede só o arquivo -n2 dele.
    const geladeira = encaixePorId("movel-geladeira");
    await montarConteudo(criarEncaixe(geladeira, 1), geladeira, 2, { disponiveis, carregar });
    expect(buscar.mock.calls.map(([a]) => a).slice(pedidos.length)).toEqual(["geladeira-n2.glb"]);
    aviso.mockRestore();
  }, 30_000);
});

describe("ceder a vez à página entre os modelos (mundo 2a.3, critério 4)", () => {
  it("espera ceder() antes de cada tarefa, na ordem, e para quando parar() fica verdadeiro", async () => {
    const passos = [];
    let cedidas = 0;
    const ceder = async () => {
      cedidas += 1;
      passos.push(`ceder${cedidas}`);
    };
    await montarAosPoucos([1, 2, 3], async (n) => passos.push(`tarefa${n}`), { limite: 1, ceder });
    expect(passos).toEqual(["ceder1", "tarefa1", "ceder2", "tarefa2", "ceder3", "tarefa3"]);
    let feitas = 0;
    await montarAosPoucos([1, 2, 3], async () => (feitas += 1), { limite: 1, ceder, parar: () => feitas >= 2 });
    expect(feitas).toBe(2);
  });
});
