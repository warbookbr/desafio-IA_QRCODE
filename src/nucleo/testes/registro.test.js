// Núcleo 1, critério 5 (Registro de minijogos): um minijogo registrado é
// executado com o estado do mês e o resultado volta validado; um minijogo que
// devolve resultado inválido é recusado sem alterar o estado do mês.
import { describe, expect, it } from "vitest";
import { VERSAO_CONTRATO } from "../contrato/index.js";
import { MINIJOGOS, criarRegistroDoJogo } from "../minijogos.js";
import { TIPOS_DE_MINIJOGO, criarRegistro } from "../regras/registro.js";
import { criarMinijogoDeExemplo } from "./minijogo_exemplo.js";

const estadoDoMes = () => ({
  versaoContrato: VERSAO_CONTRATO,
  mes: 3,
  semente: 2026,
  saldoCentavos: 180000,
  saude: 60,
  energia: 75,
});

function registroCom(...minijogos) {
  const registro = criarRegistro();
  for (const minijogo of minijogos) registro.registrar(minijogo);
  return registro;
}

describe("registro de minijogos", () => {
  it("executa o minijogo com o estado do mês e devolve o resultado validado", async () => {
    const exemplo = criarMinijogoDeExemplo();
    const registro = registroCom(exemplo);
    const execucao = await registro.executar("exemplo", estadoDoMes());
    expect(execucao.ok).toBe(true);
    expect(execucao.resultado).toMatchObject({ minijogo: "exemplo", variacaoSaude: 2 });
    expect(Object.isFrozen(execucao.resultado)).toBe(true);
    expect(exemplo.recebidos).toEqual([estadoDoMes()]);
  });

  it("o mesmo estado (mesma semente) gera o mesmo resultado", async () => {
    const registro = registroCom(criarMinijogoDeExemplo());
    const [a, b] = [await registro.executar("exemplo", estadoDoMes()), await registro.executar("exemplo", estadoDoMes())];
    expect(a).toEqual(b);
  });

  it("entrega ao minijogo um estado congelado, que ele não consegue alterar", async () => {
    const estado = estadoDoMes();
    const antes = structuredClone(estado);
    const trapaceiro = criarMinijogoDeExemplo({
      id: "trapaceiro",
      jogar: (recebido) => {
        recebido.saldoCentavos = 99_999_999;
        return {};
      },
    });
    const execucao = await registroCom(trapaceiro).executar("trapaceiro", estado);
    expect(execucao.ok).toBe(false);
    expect(execucao.erros.join("\n")).toMatch(/^O minijogo "trapaceiro" falhou/);
    expect(estado).toEqual(antes);
  });

  it.each([
    ["dinheiro em reais com fração", { variacaoDinheiroCentavos: -159.9 }, "número inteiro de centavos"],
    ["saúde fora do limite", { variacaoSaude: 50 }, "resultado.variacaoSaude"],
    ["campo faltando", { resumo: undefined }, "resultado.resumo: campo obrigatório faltando"],
    ["identificador de outro minijogo", { minijogo: "outro-jogo" }, 'precisa ser "exemplo"'],
  ])("recusa resultado inválido (%s) sem alterar o estado do mês", async (_nome, mudanca, trecho) => {
    const estado = estadoDoMes();
    const antes = structuredClone(estado);
    const invalido = criarMinijogoDeExemplo({ mudanca });
    const execucao = await registroCom(invalido).executar("exemplo", estado);
    expect(execucao.ok).toBe(false);
    expect(execucao.resultado).toBeUndefined();
    expect(execucao.erros.join("\n")).toContain(trecho);
    expect(execucao.erros[0]).toMatch(/^O minijogo "exemplo" devolveu um resultado inválido/);
    expect(estado).toEqual(antes);
  });

  it("recusa o minijogo que lança erro (promessa rejeitada)", async () => {
    const quebrado = criarMinijogoDeExemplo({
      jogar: async () => {
        throw new Error("faltou a cena");
      },
    });
    const execucao = await registroCom(quebrado).executar("exemplo", estadoDoMes());
    expect(execucao).toEqual({ ok: false, erros: ['O minijogo "exemplo" falhou: faltou a cena.'] });
  });

  // Revisão do PR #4, achado 9: executar nunca rejeita; erro sem texto vira
  // mensagem genérica.
  it.each([
    ["objeto sem protótipo", () => Object.create(null)],
    ["undefined", () => undefined],
    ["símbolo", () => Symbol("x")],
    ["erro sem mensagem", () => new Error("")],
    ["objeto cuja mensagem lança erro ao ser lida", () => ({ get message() { throw new Error("de novo"); } })],
  ])("recusa, sem rejeitar, o minijogo que lança %s", async (_nome, lancado) => {
    const quebrado = criarMinijogoDeExemplo({
      jogar: () => {
        throw lancado();
      },
    });
    const execucao = await registroCom(quebrado).executar("exemplo", estadoDoMes());
    expect(execucao).toEqual({ ok: false, erros: ['O minijogo "exemplo" falhou sem dizer o motivo.'] });
  });

  it("recusa, sem rejeitar, o resultado que não deixa ler as chaves", async () => {
    const traicoeiro = criarMinijogoDeExemplo({
      jogar: () =>
        new Proxy({}, {
          ownKeys() {
            throw new Error("sem chaves");
          },
        }),
    });
    const execucao = await registroCom(traicoeiro).executar("exemplo", estadoDoMes());
    expect(execucao.ok).toBe(false);
    expect(execucao.erros.join("\n")).toContain("não foi possível ler o valor");
  });

  it("recusa estado do mês inválido sem chamar o minijogo", async () => {
    const exemplo = criarMinijogoDeExemplo();
    const execucao = await registroCom(exemplo).executar("exemplo", { ...estadoDoMes(), saldoCentavos: 10.5 });
    expect(execucao.ok).toBe(false);
    expect(execucao.erros.join("\n")).toContain("estadoDoMes.saldoCentavos");
    expect(exemplo.recebidos).toEqual([]);
  });

  it("recusa executar um minijogo que não está registrado", async () => {
    const execucao = await criarRegistro().executar("fantasma", estadoDoMes());
    expect(execucao).toEqual({ ok: false, erros: ['O minijogo "fantasma" não está registrado.'] });
  });

  it("lista os minijogos registrados", () => {
    const registro = registroCom(criarMinijogoDeExemplo(), criarMinijogoDeExemplo({ id: "outro", nome: "Outro" }));
    expect(registro.listar()).toEqual([
      { id: "exemplo", nome: "Minijogo de exemplo", tipo: "recuperacao" },
      { id: "outro", nome: "Outro", tipo: "recuperacao" },
    ]);
  });

  // Núcleo 5, critério 9 (Tipo do minijogo): a tela usa o tipo para o custo de energia.
  it("lista o tipo de cada minijogo: compras ou recuperação (sem tipo, recuperação)", () => {
    const registro = registroCom({ ...criarMinijogoDeExemplo({ id: "mercado" }), tipo: "compras" }, { ...criarMinijogoDeExemplo({ id: "feira" }), tipo: "recuperacao" });
    expect(registro.listar().map((m) => [m.id, m.tipo])).toEqual([
      ["mercado", "compras"],
      ["feira", "recuperacao"],
    ]);
    expect(TIPOS_DE_MINIJOGO).toEqual(["compras", "recuperacao"]);
  });

  it("executar devolve o tipo do minijogo, para o mês aplicar o resultado pelo tipo (revisão do PR #20, achado 11)", async () => {
    const registro = registroCom({ ...criarMinijogoDeExemplo({ id: "mercado" }), tipo: "compras" }, criarMinijogoDeExemplo({ id: "feira" }));
    expect((await registro.executar("mercado", estadoDoMes())).tipo).toBe("compras");
    expect((await registro.executar("feira", estadoDoMes())).tipo).toBe("recuperacao");
  });

  it.each([
    ["sem jogar", { jogar: undefined }, /jogar/],
    ["id fora do formato", { id: "Meu Jogo" }, /id/],
    ["sem nome", { nome: "" }, /nome/],
    ["de tipo desconhecido", { tipo: "corrida" }, /tipo.*compras.*recuperacao/],
  ])("recusa registrar minijogo %s", (_nome, mudanca, mensagem) => {
    const minijogo = { ...criarMinijogoDeExemplo(), ...mudanca };
    expect(() => criarRegistro().registrar(minijogo)).toThrow(mensagem);
  });

  it("recusa registrar dois minijogos com o mesmo id", () => {
    const registro = registroCom(criarMinijogoDeExemplo());
    expect(() => registro.registrar(criarMinijogoDeExemplo())).toThrow(/já está registrado/);
  });
});

describe("minijogos do jogo (src/nucleo/minijogos.js)", () => {
  it("todos se registram sem erro e com id único", () => {
    const registro = criarRegistroDoJogo();
    expect(registro.listar().map((m) => m.id)).toEqual(MINIJOGOS.map((m) => m.id));
  });
});
