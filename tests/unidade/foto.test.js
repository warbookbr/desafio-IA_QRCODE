// Ferramenta de foto (docs/frentes/planos/..._ferramenta-de-foto.md): leitura dos
// argumentos e detecção dos elementos cortados pela borda, sem navegador.
import { describe, expect, it } from "vitest";
import { elementosCortados, lerArgumentos, MOVEIS, nomeDoArquivo, nomeDoElemento } from "../../tools/foto_regras.mjs";

describe("lerArgumentos", () => {
  it("lê vista e tamanho, com o jogo como abre (abertura) e o terreno 1 por padrão", () => {
    expect(lerArgumentos(["casa", "celular"])).toEqual({
      vista: { tipo: "casa" },
      tamanho: { nome: "celular", largura: 390, altura: 844 },
      estado: "abertura",
      terreno: 1,
      saida: null,
    });
    expect(lerArgumentos(["rua", "computador"]).tamanho).toEqual({ nome: "computador", largura: 1280, altura: 800 });
  });

  it("lê um móvel pelo id do jogo", () => {
    expect(MOVEIS).toEqual(expect.arrayContaining(["geladeira", "fogao", "sofa"]));
    expect(lerArgumentos(["movel:fogao", "celular"]).vista).toEqual({ tipo: "movel", id: "fogao" });
  });

  it("lê o estado, o terreno e a pasta de saída", () => {
    const lido = lerArgumentos(["rua", "computador", "semana-3", "--terreno", "n1", "--saida", "/tmp/x"]);
    expect(lido).toMatchObject({ estado: "semana-3", terreno: 1, saida: "/tmp/x" });
    expect(lerArgumentos(["rua", "computador", "--terreno=n1"]).terreno).toBe(1);
    expect(lerArgumentos(["rua", "computador", "--saida=/tmp/a=b/c"]).saida).toBe("/tmp/a=b/c");
  });

  it.each([
    [[], /vista/],
    [["praia", "celular"], /vista "praia"/],
    [["casa"], /tamanho/],
    [["casa", "tablet"], /tamanho "tablet"/],
    [["movel:piano", "celular"], /móvel "piano".*geladeira/],
    [["casa", "celular", "ferias"], /estado "ferias"/],
    [["casa", "celular", "--terreno", "n4"], /terreno "n4"/],
    [["casa", "celular", "--cor", "azul"], /--cor/],
    [["casa", "celular", "rancho", "semana-3"], /sobrando/],
    [["casa", "celular", "--saida"], /Falta o valor de --saida/],
    [["casa", "celular", "--saida="], /Falta o valor de --saida/],
    [["casa", "celular", "--saida", "--terreno", "n1"], /Falta o valor de --saida/],
  ])("recusa %j com mensagem clara", (argv, mensagem) => {
    expect(() => lerArgumentos(argv)).toThrow(mensagem);
  });

  it("recusa o que o jogo atual ainda não tem, dizendo isso", () => {
    expect(() => lerArgumentos(["casa", "celular", "rancho"])).toThrow(/ainda não existe no jogo/);
    expect(() => lerArgumentos(["casa", "celular", "--terreno", "n2"])).toThrow(/ainda não existe no jogo/);
    expect(() => lerArgumentos(["casa", "celular", "--terreno", "n3"])).toThrow(/ainda não existe no jogo/);
  });
});

describe("nomeDoArquivo", () => {
  it("junta vista, tamanho, estado e terreno sem dois-pontos", () => {
    expect(nomeDoArquivo(lerArgumentos(["movel:cama", "celular"]))).toBe("movel-cama_celular_abertura_n1.png");
  });
});

describe("elementosCortados", () => {
  const janela = { largura: 390, altura: 844 };
  const r = (nome, x, y, largura, altura) => ({ nome, x, y, largura, altura });

  it("acha os que passam de qualquer borda, no formato do foraDaJanela", () => {
    const lista = [
      r("dentro", 10, 10, 100, 40),
      r("esquerda", -20, 100, 60, 40),
      r("direita", 350, 100, 60, 40),
      r("topo", 10, -5, 60, 40),
      r("base", 10, 820, 60, 40),
      r("canto", 370, 830, 60, 40),
    ];
    expect(elementosCortados(lista, janela)).toEqual(["esquerda -20,100 60x40", "direita 350,100 60x40", "topo 10,-5 60x40", "base 10,820 60x40", "canto 370,830 60x40"]);
  });

  it("conta também o que saiu inteiro da tela", () => {
    expect(elementosCortados([r("longe", 500, 100, 40, 40), r("acima", 10, -90, 40, 40)], janela)).toEqual(["longe 500,100 40x40", "acima 10,-90 40x40"]);
  });

  it("tolera meio pixel de arredondamento", () => {
    expect(elementosCortados([r("encostado", -0.4, -0.4, 390.4, 844.3)], janela)).toEqual([]);
  });
});

describe("nomeDoElemento", () => {
  it("usa o aria-label ou o primeiro texto, com os espaços juntados", () => {
    expect(nomeDoElemento("Menu", ["x"])).toBe("Menu");
    expect(nomeDoElemento(null, ["  ", " Avançar\n  semana ", "Para a semana 3"])).toBe("Avançar semana");
    expect(nomeDoElemento(null, [])).toBe("(sem nome)");
  });
});
