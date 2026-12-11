// Mundo 2a.1 (regras da tela): a tela inicial, a partida por trás dos
// números, melhorar este e o conjunto (critério 8), o rancho, o resumo e o
// cartão do balanço.
import { describe, expect, it } from "vitest";
import { URGENTE } from "../regras/exemplos.js";
import { objetoPorId } from "../regras/objetos.js";
import { precoDoNivel } from "../regras/precos.js";
import {
  abrirBalao,
  alternarCofrinho,
  alternarMenu,
  avancarSemana,
  comecarPartida,
  criarEstadoInicial,
  escolherNoBalao,
  fecharCartao,
  fecharTudo,
  jogarAcao,
  melhorarConjunto,
  melhorarEste,
  naTelaInicial,
  nivelDe,
  ofertaDeMelhoria,
  pausado,
} from "../regras/tela.js";

const cerca = objetoPorId("cerca");
const RANCHO = [{ tipo: "oferta", levar: false }, ...[1, 2, 3, 4].map((semana) => ({ tipo: "prato", semana, prato: "simples" }))];

/** Partida começada na normal, com o rancho feito e, se dado, dinheiro guardado no cofrinho. */
function emJogo() {
  return RANCHO.reduce((e, acao) => jogarAcao(e, acao), comecarPartida(criarEstadoInicial(), { semente: 5 }));
}
const SALDO_DEPOIS_DO_RANCHO = 140500 - 4 * 25900 - 900;

describe("tela inicial e partida", () => {
  it("a resposta à oferta vira aviso rápido", () => {
    const inicio = comecarPartida(criarEstadoInicial(), { semente: 5 });
    expect(jogarAcao(inicio, { tipo: "oferta", levar: false }).aviso).toBe("Você deixou a oferta.");
    const levou = jogarAcao(inicio, { tipo: "oferta", levar: true });
    expect(levou.aviso).toMatch(/^Boa compra/);
  });

  it("sem partida, a tela inicial pausa o jogo; começar na normal abre o mês 1 na etapa do rancho", () => {
    const inicio = criarEstadoInicial();
    expect(naTelaInicial(inicio)).toBe(true);
    expect(pausado(inicio)).toBe(true);
    const jogo = comecarPartida(inicio, { semente: 1 });
    expect(jogo).toMatchObject({ mes: 1, semana: 1, etapa: "rancho" });
    expect(jogo.medidores).toEqual({ dinheiro: 140500, reserva: 0, saude: 60, energia: jogo.partida.mes.energia, bemEstar: jogo.partida.mes.bemEstar });
    expect(jogo.meta.nome).toBe("Vasinhos de temperos");
  });

  it("tranquila e apertada não começam (em desenvolvimento)", () => {
    const e = comecarPartida(criarEstadoInicial(), { semente: 1, dificuldade: "apertada" });
    expect(naTelaInicial(e)).toBe(true);
    expect(e.erro).toMatch(/em desenvolvimento/);
  });

  it("avançar com o rancho por fazer abre o rancho; o portão também", () => {
    const jogo = comecarPartida(criarEstadoInicial(), { semente: 1 });
    const rancho = avancarSemana(jogo);
    expect(rancho.rancho).toBe(true);
    expect(pausado(rancho)).toBe(true);
    expect(fecharTudo(rancho).rancho).toBe(false);
    expect(escolherNoBalao(abrirBalao(jogo, "portao"), "portao", 0).rancho).toBe(true);
  });

  it("o rancho feito fecha o diálogo e tira o dinheiro pela partida", () => {
    const e = emJogo();
    expect(e).toMatchObject({ etapa: "semana", rancho: false });
    expect(e.medidores.dinheiro).toBe(SALDO_DEPOIS_DO_RANCHO);
  });

  it("avançar abre o resumo da semana; na semana 4 abre o cartão, e fechar começa o mês 2", () => {
    let e = avancarSemana(emJogo());
    expect(e).toMatchObject({ semana: 2, resumo: true });
    expect(pausado(e)).toBe(true);
    e = fecharTudo(e);
    e = fecharTudo(avancarSemana(e));
    e = fecharTudo(avancarSemana(e));
    expect(e.semana).toBe(4);
    e = avancarSemana(e);
    expect(e.cartao).toBe(true);
    expect(fecharTudo(e)).toBe(e);
    e = fecharCartao(e);
    expect(e).toMatchObject({ cartao: false, mes: 2, semana: 1, etapa: "rancho" });
  });

  it("o cofrinho guarda pela partida e a meta mede o guardado", () => {
    const e = jogarAcao(alternarCofrinho(emJogo()), { tipo: "guardar", valorCentavos: 10000 });
    expect(e.medidores).toMatchObject({ dinheiro: SALDO_DEPOIS_DO_RANCHO - 10000, reserva: 10000 });
  });

  it("uma ação recusada não muda a partida e guarda o erro", () => {
    const e = emJogo();
    const recusada = jogarAcao(e, { tipo: "guardar", valorCentavos: 99999999 });
    expect(recusada.partida).toBe(e.partida);
    expect(recusada.erro).toBeTruthy();
  });
});

describe("melhorar este e melhorar o conjunto (critério 8)", () => {
  it("o preço vem de bens.json; a geladeira não tem conjunto", () => {
    const oferta = ofertaDeMelhoria(emJogo(), "geladeira");
    expect(oferta.nivel).toBe(1);
    expect(oferta.este).toMatchObject({ nivel: 2, preco: precoDoNivel("geladeira", 2) });
    expect(oferta.este.falta).toBe(precoDoNivel("geladeira", 2) - SALDO_DEPOIS_DO_RANCHO);
    expect(oferta.conjunto).toBeNull();
  });

  it("melhorar este sobe só aquele módulo da cerca e cobra pela partida", () => {
    const depois = melhorarEste(emJogo(), "cerca", "cerca-fundo-m7p5-zm6");
    expect(depois.niveis["cerca-fundo-m7p5-zm6"]).toBe(2);
    expect(depois.niveis["cerca-fundo-m6p5-zm6"]).toBe(1);
    expect(depois.medidores.dinheiro).toBe(SALDO_DEPOIS_DO_RANCHO - precoDoNivel("cerca", 2));
    expect(depois.partida.casa).toEqual({ "cerca-fundo-m7p5-zm6": 2 });
  });

  it("o conjunto só aparece com duas ou mais peças atrasadas e cobra só o que falta", () => {
    let e = emJogo();
    expect(ofertaDeMelhoria(e, "janelas").conjunto.alvos).toHaveLength(3);
    e = melhorarEste(e, "cerca", cerca.alvos[0]);
    const oferta = ofertaDeMelhoria(e, "cerca");
    expect(oferta.conjunto.alvos).toEqual(cerca.alvos.slice(1));
    expect(oferta.conjunto.preco).toBe((cerca.alvos.length - 1) * precoDoNivel("cerca", 2));
    expect(oferta.conjunto.falta).toBe(oferta.conjunto.preco - e.medidores.dinheiro);
    expect(melhorarConjunto(e, "cerca")).toBe(e);
  });

  it("o que falta no dinheiro sai do cofrinho", () => {
    const e = melhorarEste(jogarAcao(emJogo(), { tipo: "guardar", valorCentavos: SALDO_DEPOIS_DO_RANCHO }), "cerca");
    expect(e.medidores).toMatchObject({ dinheiro: 0, reserva: SALDO_DEPOIS_DO_RANCHO - precoDoNivel("cerca", 2) });
  });

  it("com o conjunto todo no mesmo nível menos uma peça, só sobra \"Melhorar este\"", () => {
    const cercaToda = { ...criarEstadoInicial().niveis };
    for (const a of cerca.alvos.slice(1)) cercaToda[a] = 2;
    const oferta = ofertaDeMelhoria({ ...emJogo(), niveis: cercaToda }, "cerca", cerca.alvos[0]);
    expect(oferta.conjunto).toBeNull();
    expect(oferta.este.nivel).toBe(2);
  });

  it("no nível 3 não há melhoria; objeto sem nível não oferece", () => {
    const niveis = { ...criarEstadoInicial().niveis, "movel-mesa": 3 };
    expect(nivelDe({ ...emJogo(), niveis }, "mesa")).toBe(3);
    expect(ofertaDeMelhoria({ ...emJogo(), niveis }, "mesa").este).toBeNull();
    expect(ofertaDeMelhoria(emJogo(), "portao")).toBeNull();
  });
});

describe("pausa", () => {
  it("com o rancho aberto, nada abre e o menu não alterna", () => {
    const rancho = avancarSemana(comecarPartida(criarEstadoInicial(), { semente: 1 }));
    expect(abrirBalao(rancho, "geladeira")).toBe(rancho);
    expect(alternarMenu(rancho)).toBe(rancho);
    expect(avancarSemana(rancho)).toBe(rancho);
  });
});

describe("o carro quebrou (dados do urgente, que volta na etapa 2b)", () => {
  it("são as três opções pedidas, cada uma com preço e com o caminho para o trabalho", () => {
    expect(URGENTE.escolhas.map((e) => e.texto)).toEqual(["Levar ao mecânico", "Mecânico mais barato", "Deixar parado e ir de ônibus"]);
    for (const escolha of URGENTE.escolhas) expect(escolha.trabalho).toMatch(/ônibus|carro/);
  });
});

describe("rótulo dos objetos na lista acessível", () => {
  it("diz o nível nos melhoráveis e só o nome nos outros", async () => {
    const tela = await import("../regras/tela.js");
    const estado = emJogo();
    expect(tela.rotuloDoObjeto(estado, "geladeira")).toBe("Geladeira, nível 1 de 3");
    expect(tela.rotuloDoObjeto(estado, "portao")).toBe("Portão");
    expect(tela.rotuloDoObjeto(tela.melhorarEste(estado, "cerca"), "cerca")).toBe("Cerca, nível 2 de 3");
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
    expect(tela.ofertaDeMelhoria(emJogo(), "placa-a-venda")).toBeNull();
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
