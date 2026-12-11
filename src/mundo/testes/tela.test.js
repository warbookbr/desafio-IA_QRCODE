// Mundo 1, critérios 3, 5 e 6 (regras da tela): melhorar este e todos, o
// evento urgente pausa e o cartão do balanço no fim do mês.
import { describe, expect, it } from "vitest";
import { MEDIDORES_INICIAIS, MELHORIAS, URGENTE } from "../regras/exemplos.js";
import { objetoPorId } from "../regras/objetos.js";
import {
  abrirBalao,
  alternarMenu,
  avancarSemana,
  criarEstadoInicial,
  escolherUrgente,
  fecharCartao,
  fecharTudo,
  melhorarEste,
  melhorarTodos,
  nivelDe,
  ofertaDeMelhoria,
  pausado,
} from "../regras/tela.js";

const cerca = objetoPorId("cerca");

describe("balão e foco", () => {
  it("abre o balão do objeto no alvo tocado e foca o objeto", () => {
    const estado = abrirBalao(criarEstadoInicial(), "cerca", "cerca-fundo-m7p5-zm6");
    expect(estado.balao).toEqual({ objeto: "cerca", alvo: "cerca-fundo-m7p5-zm6" });
    expect(estado.foco).toBe("cerca");
  });

  it("aberto pela lista, usa o alvo de foco do objeto", () => {
    expect(abrirBalao(criarEstadoInicial(), "cerca").balao.alvo).toBe(cerca.foco);
  });

  it("Esc fecha o balão e o menu", () => {
    const aberto = alternarMenu(criarEstadoInicial());
    expect(aberto.menu).toBe(true);
    expect(fecharTudo(aberto).menu).toBe(false);
    expect(fecharTudo(abrirBalao(criarEstadoInicial(), "mesa")).balao).toBeNull();
  });
});

describe("melhorar este e melhorar todos", () => {
  it("a geladeira começa no nível 1 e oferece o nível 2 pelo preço de exemplo", () => {
    const oferta = ofertaDeMelhoria(criarEstadoInicial(), "geladeira");
    expect(oferta.nivel).toBe(1);
    expect(oferta.texto).toBe("Geladeira velha. Gasta mais energia e estraga comida.");
    expect(oferta.este).toMatchObject({ nivel: 2, preco: 249900, falta: 0 });
    expect(oferta.todos).toBeNull();
  });

  it("melhorar este sobe só aquele módulo da cerca e cobra o preço", () => {
    const inicio = criarEstadoInicial();
    const depois = melhorarEste(inicio, "cerca", "cerca-fundo-m7p5-zm6");
    expect(depois.niveis["cerca-fundo-m7p5-zm6"]).toBe(2);
    expect(depois.niveis["cerca-fundo-m6p5-zm6"]).toBe(1);
    expect(depois.medidores.dinheiro).toBe(MEDIDORES_INICIAIS.dinheiro - MELHORIAS.cerca.precos[2]);
  });

  it("melhorar todos cobra a soma dos módulos que mudam", () => {
    const umJa = melhorarEste(criarEstadoInicial(), "cerca", "cerca-fundo-m7p5-zm6");
    const oferta = ofertaDeMelhoria(umJa, "cerca");
    expect(oferta.todos.alvos).toHaveLength(cerca.alvos.length - 1);
    expect(oferta.todos.preco).toBe((cerca.alvos.length - 1) * MELHORIAS.cerca.precos[2]);
    const todos = melhorarTodos(umJa, "cerca");
    expect(cerca.alvos.every((alvo) => todos.niveis[alvo] === 2)).toBe(true);
    expect(todos.medidores.dinheiro).toBe(umJa.medidores.dinheiro - oferta.todos.preco);
  });

  it("no nível 3 não há melhoria", () => {
    let estado = criarEstadoInicial();
    estado = melhorarEste(estado, "mesa");
    estado = melhorarEste(estado, "mesa");
    expect(nivelDe(estado, "mesa")).toBe(3);
    expect(ofertaDeMelhoria(estado, "mesa").este).toBeNull();
  });

  it("sem dinheiro, a melhoria mostra quanto falta e não muda nada", () => {
    const estado = criarEstadoInicial();
    const oferta = ofertaDeMelhoria(estado, "piso");
    const caro = melhorarEste(melhorarEste(estado, "geladeira"), "piso");
    expect(oferta.este.falta).toBe(0);
    expect(ofertaDeMelhoria(caro, "piso").este.falta).toBeGreaterThan(0);
    expect(melhorarEste(caro, "piso")).toBe(caro);
  });

  it("objetos sem nível não oferecem melhoria", () => {
    expect(ofertaDeMelhoria(criarEstadoInicial(), "portao")).toBeNull();
  });
});

describe("evento urgente pausa o jogo", () => {
  it("o primeiro avanço abre o urgente e, enquanto ele está aberto, nada mais muda", () => {
    const urgente = avancarSemana(criarEstadoInicial());
    expect(urgente.urgente).toBe(URGENTE.id);
    expect(urgente.semana).toBe(2);
    expect(pausado(urgente)).toBe(true);
    expect(abrirBalao(urgente, "geladeira")).toBe(urgente);
    expect(avancarSemana(urgente)).toBe(urgente);
    expect(alternarMenu(urgente)).toBe(urgente);
    expect(melhorarEste(urgente, "geladeira")).toBe(urgente);
    expect(fecharTudo(urgente)).toBe(urgente);
  });

  it("a escolha fecha o urgente, aplica o custo e avança a semana", () => {
    const depois = escolherUrgente(avancarSemana(criarEstadoInicial()), 0);
    expect(depois.urgente).toBeNull();
    expect(depois.semana).toBe(3);
    expect(depois.medidores.dinheiro).toBe(MEDIDORES_INICIAIS.dinheiro - URGENTE.escolhas[0].custo);
  });
});

describe("o carro quebrou: cada opção diz como a pessoa vai ao trabalho", () => {
  it("são as três opções pedidas, cada uma com preço e com o caminho para o trabalho", () => {
    expect(URGENTE.escolhas.map((e) => e.texto)).toEqual(["Levar ao mecânico", "Mecânico mais barato", "Deixar parado e ir de ônibus"]);
    expect(URGENTE.escolhas.map((e) => e.detalhe)).toEqual([
      "R$ 650 agora; ônibus R$ 45 até o carro voltar na semana seguinte",
      "R$ 350; pode quebrar de novo",
      "R$ 180 por mês e energia −10 por mês até consertar",
    ]);
    for (const escolha of URGENTE.escolhas) expect(escolha.trabalho).toMatch(/ônibus|carro/);
    expect(URGENTE.escolhas.every((e) => e.custo > 0)).toBe(true);
  });
});

describe("cartão do balanço", () => {
  it("avançar na semana 4 abre o cartão; fechar começa o mês seguinte", () => {
    let estado = escolherUrgente(avancarSemana(criarEstadoInicial()), 1);
    estado = avancarSemana(estado);
    expect(estado.semana).toBe(4);
    estado = avancarSemana(estado);
    expect(estado.cartao).toBe(true);
    expect(pausado(estado)).toBe(true);
    estado = fecharCartao(estado);
    expect(estado).toMatchObject({ cartao: false, mes: 2, semana: 1 });
  });
});

describe("rótulo dos objetos na lista acessível", () => {
  it("diz o nível nos melhoráveis e só o nome nos outros", async () => {
    const tela = await import("../regras/tela.js");
    const estado = tela.criarEstadoInicial();
    expect(tela.rotuloDoObjeto(estado, "geladeira")).toBe("Geladeira, nível 1 de 3");
    expect(tela.rotuloDoObjeto(estado, "portao")).toBe("Portão");
    expect(tela.rotuloDoObjeto(tela.melhorarEste(tela.abrirBalao(estado, "fogao"), "fogao", "fogao"), "fogao")).toBe("Fogão, nível 2 de 3");
  });
});

describe("placa À VENDA (Modelos 3D 2: ponto de toque da compra da expansão)", () => {
  it("é um objeto tocável sem nível, na placa da cena n1, com balão provisório sem compra", async () => {
    const { objetoDoAlvo } = await import("../regras/objetos.js");
    const { encaixePorId } = await import("../regras/encaixes.js");
    const { BALOES } = await import("../regras/exemplos.js");
    const tela = await import("../regras/tela.js");
    expect(encaixePorId("placa-a-venda")).toMatchObject({ peca: "placa-a-venda.glb", rotY: 45, pos: [3.4, 0.03, 6.8] });
    expect(objetoDoAlvo("placa-a-venda")).toBe("placa-a-venda");
    expect(objetoPorId("placa-a-venda").melhoravel).toBe(false);
    expect(tela.ofertaDeMelhoria(tela.criarEstadoInicial(), "placa-a-venda")).toBeNull();
    expect(BALOES["placa-a-venda"].escolhas).toEqual(["Fechar"]);
  });

  // Revisão do PR #24, achado 9: os objetos e o foco da placa dependem do terreno atual.
  it("os objetos seguem o terreno: a placa do n2 é a dos fundos, o n3 não tem placa, e todo alvo existe no terreno", async () => {
    const { objetosDoTerreno } = await import("../regras/objetos.js");
    const { encaixesDoTerreno, topoDoEncaixe } = await import("../regras/encaixes.js");
    for (const terreno of [1, 2, 3]) {
      const objetos = objetosDoTerreno(terreno);
      const ids = new Set(encaixesDoTerreno(terreno).map((e) => e.id));
      for (const objeto of objetos.OBJETOS) {
        expect(ids.has(objeto.foco) || objeto.ponto !== null, `${terreno} ${objeto.id} ${objeto.foco}`).toBe(true);
        for (const alvo of objeto.alvos) {
          expect(ids.has(alvo) || ["parede-interna", "piso"].includes(alvo), `${terreno} ${alvo}`).toBe(true);
          expect(objetos.objetoDoAlvo(alvo)).toBe(objeto.id);
        }
      }
      const cercas = [...ids].filter((id) => id.startsWith("cerca-")).length;
      expect(objetos.objetoPorId("cerca").alvos).toHaveLength(cercas);
    }
    const n2 = objetosDoTerreno(2);
    const placaN2 = encaixesDoTerreno(2).find((e) => e.id === "placa-a-venda");
    expect(n2.objetoPorId("placa-a-venda").foco).toBe("placa-a-venda");
    expect(n2.pontoDoBalao("placa-a-venda")).toEqual(topoDoEncaixe(placaN2));
    expect(placaN2.pos).toEqual([7, 0.03, -7]);
    expect(objetosDoTerreno(3).objetoPorId("placa-a-venda")).toBeUndefined();
    expect(objetosDoTerreno(3).objetoDoAlvo("carro")).toBe("carro");
  });

  it("o balão da placa diz \"ao lado\" no terreno n1 e \"nos fundos\" no n2", async () => {
    const { BALOES, textoDoBalao } = await import("../regras/exemplos.js");
    expect(textoDoBalao("placa-a-venda", 1)).toMatch(/terreno ao lado/);
    expect(textoDoBalao("placa-a-venda", 2)).toMatch(/terreno nos fundos/);
    expect(textoDoBalao("placa-a-venda")).toBe(textoDoBalao("placa-a-venda", 1));
    expect(textoDoBalao("carro", 2)).toBe(BALOES.carro.texto);
  });
});
