// Mundo 2a.1 (regras da tela): a tela inicial, a partida por trás dos
// números, melhorar este e o conjunto (critério 8), o rancho, o resumo e o
// cartão do balanço.
import { describe, expect, it } from "vitest";
import { URGENTE } from "../regras/exemplos.js";
import { objetoPorId } from "../regras/objetos.js";
import { precoDoNivel } from "../regras/precos.js";
import { dinheiro as dinheiroDaTela } from "../regras/formato.js";
import { ENTRADA_DO_TERRENO_CENTAVOS } from "../regras/roteiro.js";
import {
  abrirBalao,
  alternarCofrinho,
  alternarMenu,
  avancarSemana,
  comecarPartida,
  criarEstadoInicial,
  escolherNoBalao,
  fecharCartao,
  fecharResumo,
  fecharTudo,
  fraseDoBalanco,
  jogarAcao,
  linhaDoTotalDoRancho,
  linhasDoBalanco,
  medidoresDoBalanco,
  melhorarConjunto,
  melhorarEste,
  naTelaInicial,
  nivelDe,
  ofertaDeMelhoria,
  pausado,
  pedirRecomeco,
  recomecar,
  comprarMicroOndas,
  melhorarTrecho,
  ofertaDoMicroOndas,
  textoDaPlaca,
  cancelarRecomeco,
  ROTEIRO,
} from "../regras/tela.js";

const cerca = objetoPorId("cerca");
const RANCHO = [{ tipo: "oferta", levar: false }, ...[1, 2, 3, 4].map((semana) => ({ tipo: "prato", semana, prato: "simples" })), { tipo: "pagar" }];

/** Partida começada na normal, com o rancho feito e, se dado, dinheiro guardado no cofrinho. */
function emJogo() {
  return RANCHO.reduce((e, acao) => jogarAcao(e, acao), comecarPartida(criarEstadoInicial(), { semente: 5 }));
}
const SALDO_DEPOIS_DO_RANCHO = 140500 - 4 * 25900 - 900;

/** A partida no mês dado, com o rancho feito em todos (o dinheiro que sobra passa de um mês para o outro). */
function noMes(numero) {
  let e = emJogo();
  while (e.mes < numero) {
    for (let s = 0; s < 4; s++) e = fecharResumo(avancarSemana(e));
    e = RANCHO.reduce((x, acao) => jogarAcao(x, acao), fecharCartao(e));
  }
  return e;
}

describe("tela inicial e partida", () => {
  it("a resposta à oferta vira aviso e diz se era boa compra, levando ou deixando", () => {
    const inicio = comecarPartida(criarEstadoInicial(), { semente: 5 });
    expect(jogarAcao(inicio, { tipo: "oferta", levar: false }).aviso).toBe("Era boa compra: o feijão do fardo sairia mais barato que o da lista.");
    expect(jogarAcao(inicio, { tipo: "oferta", levar: true }).aviso).toMatch(/^Boa compra/);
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
    expect(e.erro.texto).toMatch(/em desenvolvimento/);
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

  it("na semana 4, o que mudou nela aparece num resumo antes do cartão do balanço", () => {
    let e = emJogo();
    for (let i = 0; i < 3; i++) e = fecharTudo(avancarSemana(e));
    e = avancarSemana(jogarAcao(e, { tipo: "guardar", valorCentavos: 5000 }));
    expect(e).toMatchObject({ resumo: true, cartao: false, etapa: "balanco" });
    expect(e.partida.resumo.semana).toBe(4);
    e = fecharTudo(e);
    expect(e).toMatchObject({ resumo: false, cartao: true });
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

  it("uma ação recusada não muda a partida e guarda o erro em reais, sem \"reserva\"", () => {
    const e = emJogo();
    const recusada = jogarAcao(e, { tipo: "guardar", valorCentavos: 99999999 });
    expect(recusada.partida).toBe(e.partida);
    expect(recusada.erro.texto).toBe("Não dá para guardar R$ 999.999,99: o dinheiro do mês é R$ 360.");
    expect(jogarAcao(e, { tipo: "tirar", valorCentavos: 5000 }).erro.texto).toBe("Não dá para tirar R$ 50: o cofrinho tem R$ 0.");
    expect(recusada.erro.texto).not.toMatch(/reserva|centavos/i);
  });

  it("a mesma recusa duas vezes é um erro novo, para aparecer de novo", () => {
    const primeira = jogarAcao(emJogo(), { tipo: "tirar", valorCentavos: 5000 });
    const segunda = jogarAcao(primeira, { tipo: "tirar", valorCentavos: 5000 });
    expect(segunda.erro).not.toBe(primeira.erro);
    expect(segunda.erro.texto).toBe(primeira.erro.texto);
  });

  it("no rancho, guardar e melhorar são recusados com \"Antes, as compras do mês.\"", () => {
    const inicio = comecarPartida(criarEstadoInicial(), { semente: 5 });
    expect(jogarAcao(inicio, { tipo: "guardar", valorCentavos: 5000 }).erro.texto).toBe("Antes, as compras do mês.");
  });

  it("Recomeçar pede confirmação; cancelar volta ao jogo e confirmar volta à tela inicial", () => {
    const e = emJogo();
    expect(recomecar(e)).toBe(e);
    const pergunta = pedirRecomeco(e);
    expect(pergunta.confirmarRecomeco).toBe(true);
    expect(pausado(pergunta)).toBe(true);
    expect(cancelarRecomeco(pergunta).partida).toBe(e.partida);
    expect(fecharTudo(pergunta).confirmarRecomeco).toBe(false);
    expect(naTelaInicial(recomecar(pergunta))).toBe(true);
  });

  it("o aviso do save fica na tela inicial até a partida começar", () => {
    const e = criarEstadoInicial(null, { avisoDoSave: "outra versão" });
    expect(e.avisoDoSave).toBe("outra versão");
    expect(comecarPartida(e, { semente: 1 }).avisoDoSave).toBeNull();
  });
});

describe("balanço", () => {
  it("as linhas somam o que sobrou, com o mês anterior, e separam guardado, tirado, melhoria e imprevisto", () => {
    const b = {
      saldoInicialCentavos: 5000,
      saldoFinalCentavos: 5000 + 300000 - 159500 - 104500 - 10000 + 4000 - 21000 - 11500,
      lancamentos: [
        { tipo: "renda", descricao: "Renda", valorCentavos: 300000 },
        { tipo: "conta", descricao: "Luz", valorCentavos: -159500 },
        { tipo: "minijogo", descricao: "Rancho", valorCentavos: -104500 },
        { tipo: "reserva", descricao: "Guardado", valorCentavos: -10000 },
        { tipo: "reserva", descricao: "Retirado", valorCentavos: 4000 },
        { tipo: "imprevisto", descricao: "Melhoria da casa: Sofá novo (nível 2)", valorCentavos: -21000 },
        { tipo: "imprevisto", descricao: "O botijão acabou antes.", valorCentavos: -11500 },
      ],
    };
    const linhas = linhasDoBalanco(b);
    expect(linhas.map((l) => l.rotulo)).toEqual(["Do mês anterior", "Salário", "Contas fixas", "Comida", "Melhorias da casa", "Imprevistos", "Guardado no cofrinho", "Tirado do cofrinho"]);
    expect(linhas.reduce((s, l) => s + l.valor, 0)).toBe(b.saldoFinalCentavos);
  });

  it("no mês 2 da partida, as linhas do cartão somam o saldo final", () => {
    let e = emJogo();
    for (let i = 0; i < 4; i++) e = fecharTudo(avancarSemana(e));
    e = fecharCartao(e);
    for (const acao of RANCHO) e = jogarAcao(e, acao);
    e = jogarAcao(e, { tipo: "guardar", valorCentavos: 5000 });
    for (let i = 0; i < 4; i++) e = fecharTudo(avancarSemana(e));
    const b = e.partida.balanco;
    expect(b.mes).toBe(2);
    expect(linhasDoBalanco(b).reduce((s, l) => s + l.valor, 0)).toBe(b.saldoFinalCentavos);
    expect(linhasDoBalanco(b)[0].rotulo).toBe("Do mês anterior");
  });
});

describe("melhorar este e melhorar o conjunto (critério 8)", () => {
  it("as janelas só melhoram em conjunto: o balão não tem \"Melhorar este\"", () => {
    const oferta = ofertaDeMelhoria(emJogo(), "janelas");
    expect(oferta.este).toBeNull();
    expect(oferta.conjunto.alvos).toEqual(objetoPorId("janelas").alvos);
    expect(oferta.proximoNome).toBe(oferta.nomes[1]);
  });

  it("o resumo diz o nome da melhoria com o gênero da peça", () => {
    const e = fecharTudo(avancarSemana(melhorarTrecho(jogarAcao(noMes(3), { tipo: "guardar", valorCentavos: 1 }), "cerca")));
    expect(e.partida.resumo.linhas.map((l) => l.causa)).toContain("Cerca nova");
  });

  it("o preço vem de bens.json; a geladeira não tem conjunto", () => {
    const oferta = ofertaDeMelhoria(emJogo(), "geladeira");
    expect(oferta.nivel).toBe(1);
    expect(oferta.este).toMatchObject({ nivel: 2, preco: precoDoNivel("geladeira", 2) });
    expect(oferta.este.falta).toBe(precoDoNivel("geladeira", 2) - SALDO_DEPOIS_DO_RANCHO);
    expect(oferta.conjunto).toBeNull();
  });

  it("melhorar este sobe só a peça tocada e cobra pela partida (a mesa)", () => {
    const e = noMes(3);
    const depois = melhorarEste(e, "mesa");
    expect(depois.niveis["movel-mesa"]).toBe(2);
    expect(depois.medidores.dinheiro).toBe(e.medidores.dinheiro - precoDoNivel("mesa", 2));
  });

  it("sem dinheiro para a cerca toda, \"Melhorar a cerca toda\" não faz nada", () => {
    const e = emJogo();
    expect(melhorarConjunto(e, "cerca")).toBe(e);
  });

  it("\"Melhorar a cerca toda\" sobe todos os módulos ao nível 2 e cobra os 52 (revisão do PR #45, achado 1)", () => {
    const e = noMes(10);
    const preco = cerca.alvos.length * precoDoNivel("cerca", 2);
    expect(cerca.alvos).toHaveLength(52);
    expect(ofertaDeMelhoria(e, "cerca").conjunto).toMatchObject({ nivel: 2, preco, falta: 0 });
    const depois = melhorarConjunto(e, "cerca");
    expect(cerca.alvos.every((a) => depois.niveis[a] === 2)).toBe(true);
    expect(depois.medidores.dinheiro + depois.medidores.reserva).toBe(e.medidores.dinheiro + e.medidores.reserva - preco);
  });

  it("com a frente feita, a cerca toda cobra só os 44 módulos que faltam", () => {
    const e = melhorarTrecho(noMes(10), "cerca");
    const depois = melhorarConjunto(e, "cerca");
    expect(e.medidores.dinheiro - depois.medidores.dinheiro).toBe(44 * precoDoNivel("cerca", 2));
    expect(cerca.alvos.every((a) => depois.niveis[a] === 2)).toBe(true);
  });

  it("o que falta no dinheiro sai do cofrinho", () => {
    const e0 = noMes(3);
    const saldo = e0.medidores.dinheiro;
    const e = melhorarTrecho(jogarAcao(e0, { tipo: "guardar", valorCentavos: saldo }), "cerca");
    expect(e.medidores).toMatchObject({ dinheiro: 0, reserva: saldo - 8 * precoDoNivel("cerca", 2) });
  });

  it("no nível 3 não há melhoria; objeto sem nível não oferece", () => {
    const niveis = { ...criarEstadoInicial().niveis, "movel-mesa": 3 };
    expect(nivelDe({ ...emJogo(), niveis }, "mesa")).toBe(3);
    expect(ofertaDeMelhoria({ ...emJogo(), niveis }, "mesa").este).toBeNull();
    expect(ofertaDeMelhoria(emJogo(), "portao")).toBeNull();
  });
});

describe("cerca vendida só a frente ou toda (mundo 2a.3, critério 2)", () => {
  const frente = cerca.alvos.filter((a) => a.startsWith("cerca-frente-"));

  it("o balão da cerca oferece \"a frente\" (8 módulos) e \"a cerca toda\", sem \"Melhorar este\"", () => {
    const oferta = ofertaDeMelhoria(emJogo(), "cerca", cerca.alvos.at(-1));
    expect(oferta.este).toBeNull();
    expect(frente).toHaveLength(8);
    expect(oferta.trecho).toMatchObject({ nome: "a frente", nivel: 2, preco: 8 * precoDoNivel("cerca", 2) });
    expect([...oferta.trecho.alvos].sort()).toEqual([...frente].sort());
    expect(oferta.conjunto.alvos).toHaveLength(cerca.alvos.length);
  });

  it("a frente custa o mesmo que a meta \"Cerca da frente\" do mês 3, e comprar cumpre o que a meta pede", () => {
    const meta = ROTEIRO.meses[2].meta;
    expect(meta.nome).toBe("Cerca da frente");
    const e = noMes(3);
    expect(e.meta).toEqual(meta);
    expect(ofertaDeMelhoria(e, "cerca").trecho.preco).toBe(meta.precoCentavos);
    // No mês 1, o dinheiro não cobre: o botão diz quanto falta.
    expect(ofertaDeMelhoria(emJogo(), "cerca").trecho.falta).toBe(meta.precoCentavos - SALDO_DEPOIS_DO_RANCHO);
    const depois = melhorarTrecho(e, "cerca");
    for (const a of frente) expect(depois.niveis[a]).toBe(2);
    expect(cerca.alvos.filter((a) => !frente.includes(a)).every((a) => depois.niveis[a] === 1)).toBe(true);
    expect(depois.medidores.dinheiro).toBe(e.medidores.dinheiro - meta.precoCentavos);
    expect(depois.aviso).toBe("Cerca: a frente no nível 2.");
  });

  it("meta cumprida (revisão do PR #45, achado 2): com a frente no nível 2 ou mais, a meta \"Cerca da frente\" fica cumprida", () => {
    const e = noMes(3);
    expect(e.metaCumprida).toBe(false);
    const depois = melhorarTrecho(e, "cerca");
    expect(depois.metaCumprida).toBe(true);
    // Guardar no cofrinho depois não desfaz a meta.
    expect(jogarAcao(depois, { tipo: "guardar", valorCentavos: 100 }).metaCumprida).toBe(true);
    // As metas de juntar dinheiro não ficam cumpridas por compra.
    expect(emJogo().metaCumprida).toBe(false);
  });

  it("com a frente feita, o conjunto leva o resto ao nível 2; a frente oferece o nível 3", () => {
    const e = melhorarTrecho(noMes(3), "cerca");
    const oferta = ofertaDeMelhoria(e, "cerca");
    expect(oferta.conjunto.alvos).toHaveLength(cerca.alvos.length - 8);
    expect(oferta.conjunto.nivel).toBe(2);
    expect(oferta.trecho.nivel).toBe(3);
  });
});

describe("compra do micro-ondas (mundo 2a.3, critério 1)", () => {
  it("começa sem micro-ondas (nível 0) e o balão do fogão oferece a compra por R$ 300, de bens.json", () => {
    const e = emJogo();
    expect(e.niveis["movel-micro-ondas"]).toBe(0);
    expect(ofertaDoMicroOndas(e)).toMatchObject({ preco: 30000, falta: 0 });
    expect(ROTEIRO.melhorias["micro-ondas"]).toMatchObject({ alvos: ["movel-micro-ondas"], nivelInicial: 0, nivelMaximo: 1, precos: { 1: 30000 } });
  });

  it("comprar põe o micro-ondas na casa (nível 1), cobra pela partida e não oferece de novo", () => {
    const depois = comprarMicroOndas(emJogo());
    expect(depois.niveis["movel-micro-ondas"]).toBe(1);
    expect(depois.partida.casa).toEqual({ "movel-micro-ondas": 1 });
    expect(depois.medidores.dinheiro).toBe(SALDO_DEPOIS_DO_RANCHO - 30000);
    expect(depois.aviso).toBe("Micro-ondas comprado: já está na bancada da cozinha.");
    expect(depois.balao).toBeNull();
    expect(ofertaDoMicroOndas(depois)).toBeNull();
    expect(comprarMicroOndas(depois)).toBe(depois);
  });

  it("no rancho, a compra espera as compras do mês; sem dinheiro, diz quanto falta", () => {
    const noRancho = comecarPartida(criarEstadoInicial(), { semente: 5 });
    expect(comprarMicroOndas(noRancho).erro.texto).toBe("Antes, as compras do mês.");
    const sem = { ...emJogo(), medidores: { ...emJogo().medidores, dinheiro: 10000, reserva: 5000 } };
    expect(ofertaDoMicroOndas(sem).falta).toBe(15000);
  });
});

describe("placa À venda com o preço e o que falta (mundo 2a.3, critério 3)", () => {
  it("diz a entrada do terreno e quanto falta, contando o dinheiro e o cofrinho", () => {
    const e = emJogo();
    const entrada = ROTEIRO.meses.find((m) => m.meta.nome === "Entrada do terreno").meta.precoCentavos;
    expect(entrada).toBe(ENTRADA_DO_TERRENO_CENTAVOS);
    expect(textoDaPlaca(e)).toBe(`O terreno ao lado está à venda. A entrada é de R$ 4.500. Faltam ${dinheiroDaTela(entrada - SALDO_DEPOIS_DO_RANCHO)}, contando o dinheiro e o cofrinho. A compra do terreno chega numa próxima versão do jogo.`);
    const rico = { ...e, medidores: { ...e.medidores, dinheiro: 400000, reserva: 60000 } };
    expect(textoDaPlaca(rico)).toBe("O terreno ao lado está à venda. A entrada é de R$ 4.500. O dinheiro e o cofrinho já cobrem a entrada. A compra do terreno chega numa próxima versão do jogo.");
  });

  it("no terreno 2, a placa fala do terreno nos fundos", () => {
    expect(textoDaPlaca(emJogo(), 2)).toMatch(/^O terreno nos fundos está à venda\. A entrada é de R\$ 4\.500\. Faltam .* A compra do terreno chega numa próxima versão do jogo\.$/);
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
    expect(tela.rotuloDoObjeto(tela.melhorarTrecho(noMes(3), "cerca"), "cerca")).toBe("Cerca, nível 2 de 3");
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
    const { topoDoEncaixe } = await import("../regras/encaixes.js");
    const { encaixesDoTerreno } = await import("../regras/terrenos.js");
    for (const terreno of [1, 2, 3]) {
      const objetos = objetosDoTerreno(encaixesDoTerreno(terreno));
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
    const n2 = objetosDoTerreno(encaixesDoTerreno(2));
    const placaN2 = encaixesDoTerreno(2).find((e) => e.id === "placa-a-venda");
    expect(n2.objetoPorId("placa-a-venda").foco).toBe("placa-a-venda");
    expect(n2.pontoDoBalao("placa-a-venda")).toEqual(topoDoEncaixe(placaN2));
    expect(placaN2.pos).toEqual([7, 0.03, -7]);
    expect(objetosDoTerreno(encaixesDoTerreno(3)).objetoPorId("placa-a-venda")).toBeUndefined();
    expect(objetosDoTerreno(encaixesDoTerreno(3)).objetoDoAlvo("carro")).toBe("carro");
  });

  it("o balão da placa diz \"ao lado\" no terreno n1 e \"nos fundos\" no n2", async () => {
    const { BALOES, textoDoBalao } = await import("../regras/exemplos.js");
    expect(textoDoBalao("placa-a-venda", 1)).toMatch(/terreno ao lado/);
    expect(textoDoBalao("placa-a-venda", 2)).toMatch(/terreno nos fundos/);
    expect(textoDoBalao("placa-a-venda")).toBe(textoDoBalao("placa-a-venda", 1));
    expect(textoDoBalao("carro", 2)).toBe(BALOES.carro.texto);
  });
});

describe("cartão do balanço: frase e medidores", () => {

  it("a frase usa reais inteiros, como o resto da tela, e fala em cofrinho", () => {
    expect(fraseDoBalanco({ mensagemSituacao: "O mês fechou com R$ 360,00 de sobra." })).toBe("O mês fechou com R$ 360 de sobra.");
    expect(fraseDoBalanco({ mensagemSituacao: "O mês fechou com R$ 1.360,50 de sobra." })).toBe("O mês fechou com R$ 1.360,50 de sobra.");
    expect(fraseDoBalanco({ mensagemSituacao: "O mês fechou R$ 50,00 no vermelho e a reserva de emergência cobriu tudo: nada foi para o cartão. Sobram R$ 20,00 na reserva." })).toBe("O mês fechou R$ 50 no vermelho e o cofrinho cobriu tudo: nada foi para o cartão. Sobram R$ 20 no cofrinho.");
    expect(fraseDoBalanco({ mensagemSituacao: "O mês fechou R$ 50,00 no vermelho. A reserva de emergência cobriu R$ 20,00 e R$ 30,00 foram para o cartão." })).toBe("O mês fechou R$ 50 no vermelho. O cofrinho cobriu R$ 20 e R$ 30 foram para o cartão.");
  });

  it("os medidores incluem a energia e mostram a variação com sinal ou \"sem mudança\"", () => {
    const b = { saudeInicial: 60, saudeFinal: 65, energiaDoMes: 70, energiaDoProximoMes: 67, bemEstarInicial: 50, bemEstarFinal: 50, reservaInicialCentavos: 0, reservaFinalCentavos: 10000, rendimentoReservaCentavos: 0 };
    const m = medidoresDoBalanco(b);
    expect(m.map((x) => x.id)).toEqual(["saude", "energia", "bemEstar", "reserva"]);
    expect(m.map((x) => [x.variacaoTexto, x.classe])).toEqual([["+5", "positivo"], ["−3", "negativo"], ["sem mudança", ""], ["+R$ 100", "positivo"]]);
    expect(m.every((x) => !x.variacaoTexto.includes("="))).toBe(true);
  });

  it("o balanço da partida real tem os quatro medidores e a frase sem centavos", () => {
    let e = emJogo();
    for (let i = 0; i < 4; i++) e = fecharTudo(avancarSemana(e));
    const b = e.partida.balanco;
    expect(medidoresDoBalanco(b)).toHaveLength(4);
    if (b.saldoFinalCentavos % 100 === 0) expect(fraseDoBalanco(b)).not.toMatch(/,\d\d/);
  });
});

describe("linha do total no rancho", () => {
  const inicio = () => jogarAcao(comecarPartida(criarEstadoInicial(), { semente: 5 }), { tipo: "oferta", levar: false });

  it("antes da primeira escolha, mostra só a ida ao Mercadão, explicada", () => {
    const l = linhaDoTotalDoRancho(inicio().partida);
    expect(l.rotulo).toBe("Ida ao Mercadão");
    expect(l.valorCentavos).toBe(900);
    expect(l.nota).toMatch(/pratos entram no total/);
    const levou = linhaDoTotalDoRancho(jogarAcao(comecarPartida(criarEstadoInicial(), { semente: 5 }), { tipo: "oferta", levar: true }).partida);
    expect(levou).toMatchObject({ rotulo: "Ida ao Mercadão", valorCentavos: 900 });
    expect(levou.nota).toMatch(/A oferta e os pratos entram no total/);
  });

  it("com semanas escolhidas, mostra o total delas com a ida", () => {
    let e = inicio();
    e = jogarAcao(e, { tipo: "prato", semana: 1, prato: "simples" });
    expect(linhaDoTotalDoRancho(e.partida)).toMatchObject({ rotulo: "Total da semana 1", valorCentavos: 25900 + 900 });
    e = jogarAcao(e, { tipo: "prato", semana: 2, prato: "simples" });
    const l = linhaDoTotalDoRancho(e.partida);
    expect(l).toMatchObject({ rotulo: "Total das semanas 1 e 2", valorCentavos: 2 * 25900 + 900 });
    expect(l.nota).toBe("Com a ida ao Mercadão (R$ 9).");
    for (const s of [3, 4]) e = jogarAcao(e, { tipo: "prato", semana: s, prato: "simples" });
    expect(linhaDoTotalDoRancho(e.partida).rotulo).toBe("Total do mês (4 semanas)");
  });
});

describe("cortar a grama na tela (mundo 2a.2, critério 4)", () => {
  it("o balão da grama diz o custo e o ganho e tem \"Cortar a grama\"", async () => {
    const { BALOES } = await import("../regras/exemplos.js");
    expect(BALOES.grama.escolhas).toEqual(["Cortar a grama", "Fechar"]);
    expect(BALOES.grama.texto).toMatch(/8 de energia/);
    expect(BALOES.grama.texto).toMatch(/até 3 de bem-estar/);
    expect(BALOES.grama.texto).not.toMatch(/[—–]/);
  });

  it("cortar gasta energia, dá bem-estar, fecha o balão com um aviso, e a segunda vez na semana é recusada", () => {
    const antes = abrirBalao(emJogo(), "grama");
    const depois = escolherNoBalao(antes, "grama", 0);
    expect(depois.balao).toBeNull();
    expect(depois.medidores.energia).toBe(antes.medidores.energia - 8);
    expect(depois.medidores.bemEstar).toBe(antes.medidores.bemEstar + 3);
    expect(depois.aviso).toBe("Grama cortada: energia −8, bem-estar +3.");
    const de_novo = escolherNoBalao(abrirBalao(depois, "grama"), "grama", 0);
    expect(de_novo.medidores).toEqual(depois.medidores);
    expect(de_novo.erro.texto).toBe("A grama já foi cortada nesta semana.");
  });

  it("antes do rancho, cortar a grama pede as compras do mês primeiro", () => {
    const inicio = comecarPartida(criarEstadoInicial(), { semente: 5 });
    const r = escolherNoBalao(abrirBalao(inicio, "grama"), "grama", 0);
    expect(r.erro.texto).toBe("Antes, as compras do mês.");
  });

  // Revisão do PR #43, achado 8: a falta de energia em texto da tela, não o do núcleo.
  it("sem energia, a recusa diz quanto custa e quanto tem", () => {
    let e = emJogo();
    const energia = e.medidores.energia;
    e = { ...e, partida: { ...e.partida, roteiro: { ...e.partida.roteiro, cortarGrama: { nome: "Cortar a grama", energia: energia + 1, bemEstar: 3 } } } };
    const r = escolherNoBalao(abrirBalao(e, "grama"), "grama", 0);
    expect(r.erro.texto).toBe(`Falta energia para cortar a grama: custa ${energia + 1} e você tem ${energia}.`);
  });

  // Revisão do PR #43, achado 5: o aviso mostra o ganho real; no teto do mês, a recusa em texto simples.
  it("com ganho parcial o aviso mostra o valor real, e no teto do mês a recusa diz que a grama está em dia", () => {
    const e = emJogo();
    const comTeto = { ...e, partida: { ...e.partida, roteiro: { ...e.partida.roteiro, cortarGrama: { nome: "Cortar a grama", energia: 1, bemEstar: 1000 } } } };
    const depois = escolherNoBalao(abrirBalao(comTeto, "grama"), "grama", 0);
    expect(depois.erro).toBeNull();
    const ganho = depois.medidores.bemEstar - e.medidores.bemEstar;
    expect(ganho).toBeLessThan(1000);
    expect(depois.aviso).toBe(`Grama cortada: energia −1, bem-estar +${ganho}.`);
    const semana2 = jogarAcao(depois, { tipo: "avancar" });
    const outra = escolherNoBalao(abrirBalao(fecharTudo(semana2), "grama"), "grama", 0);
    expect(outra.erro?.texto).toBe("A grama já está em dia: o bem-estar deste mês chegou ao máximo.");
  });
});
