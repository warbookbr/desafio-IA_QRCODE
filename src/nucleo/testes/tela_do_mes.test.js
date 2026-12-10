// Núcleo 5, critérios 6 (Calendário do mês), 7 (Estado vazio), 9 (Decisões do
// fim do mês), 13 (as âncoras da casa) e 19 (Espaço da dica): o estado da tela
// em regras puras, sem DOM.
import { describe, expect, it } from "vitest";
import { ANCORAS_DA_CASA, ancorasDaCasa } from "../regras/ancoras_da_casa.js";
import { CESTA_DE_REFERENCIA_CENTAVOS, cestaMinimaCentavos } from "../regras/equilibrio_da_saude.js";
import { aplicarImprevisto, aplicarResultado, comprarMelhoria, fecharMes, iniciarMes, iniciarPartida } from "../regras/mes.js";
import {
  CUSTO_DA_PARTIDA,
  DICAS_PROVISORIAS,
  MENSAGEM_SEM_MINIJOGOS,
  anuncioDoMes,
  calendarioDoMes,
  custoDeEnergia,
  linhasDoBalanco,
  opcoesDaCasa,
  opcoesDeMinijogo,
} from "../regras/tela_do_mes.js";
import { CATALOGO_DA_CASA } from "../regras/valores_da_casa.js";

const MINIJOGOS = [
  { id: "mercado-de-teste", nome: "Mercado de teste", tipo: "compras" },
  { id: "feira-de-teste", nome: "Feira de teste", tipo: "recuperacao" },
];
const compras = () => ({
  minijogo: "mercado-de-teste",
  variacaoDinheiroCentavos: -CESTA_DE_REFERENCIA_CENTAVOS,
  variacaoSaude: 3,
  itens: [{ produto: "Cesta", quantidade: 1, precoUnitarioCentavos: CESTA_DE_REFERENCIA_CENTAVOS }],
  resumo: "Comprou a cesta.",
});
const feira = () => ({ minijogo: "feira-de-teste", variacaoDinheiroCentavos: 0, variacaoSaude: 2, itens: [], resumo: "Correu pela feira." });
const ok = (aplicado) => {
  expect(aplicado.erros).toBeUndefined();
  return aplicado.mes;
};
const mesUm = () => iniciarMes(iniciarPartida({ semente: 3 }));

describe("calendário do mês (critério 6)", () => {
  it("compras sem custo; recuperação custa 20", () => {
    expect(CUSTO_DA_PARTIDA).toBe(20);
    expect([custoDeEnergia("compras"), custoDeEnergia("recuperacao")]).toEqual([0, 20]);
  });

  it("um dia de compras e floor(energia / 20) dias de partida", () => {
    const cal = calendarioDoMes(mesUm(), MINIJOGOS);
    expect(cal.dias.map((d) => d.tipo)).toEqual(["compras", "recuperacao", "recuperacao", "recuperacao", "recuperacao", "recuperacao"]);
    expect(cal.dias.every((d) => !d.feito)).toBe(true);
    expect(cal.partidasRestantes).toBe(5);
    const fraco = iniciarMes({ ...iniciarPartida({ semente: 3 }), energia: 60 });
    expect(calendarioDoMes(fraco, MINIJOGOS).dias).toHaveLength(1 + 3);
  });

  it("cada partida jogada gasta 20 e marca o dia com o nome do minijogo e o resumo", () => {
    let mes = ok(aplicarResultado(mesUm(), compras()));
    mes = ok(aplicarResultado(mes, feira(), { custoEnergia: CUSTO_DA_PARTIDA }));
    const cal = calendarioDoMes(mes, MINIJOGOS);
    expect(cal.energia).toBe(80);
    expect(cal.partidasRestantes).toBe(4);
    expect(cal.dias).toHaveLength(6);
    expect(cal.dias[0]).toMatchObject({ tipo: "compras", feito: true, texto: "Mercado de teste: Comprou a cesta." });
    expect(cal.dias[1]).toMatchObject({ tipo: "recuperacao", feito: true, texto: "Feira de teste: Correu pela feira." });
    expect(cal.dias[2]).toMatchObject({ tipo: "recuperacao", feito: false });
  });

  it("sem energia ou com as compras feitas, o minijogo fica indisponível, com o motivo", () => {
    let mes = ok(aplicarResultado(mesUm(), compras()));
    const depoisDasCompras = opcoesDeMinijogo(mes, MINIJOGOS).opcoes;
    expect(depoisDasCompras[0]).toMatchObject({ id: "mercado-de-teste", custoEnergia: 0, disponivel: false });
    expect(depoisDasCompras[0].motivo).toMatch(/compras do mês já foram feitas/);
    expect(depoisDasCompras[1]).toMatchObject({ id: "feira-de-teste", custoEnergia: 20, disponivel: true, motivo: null });
    for (let i = 0; i < 5; i += 1) mes = ok(aplicarResultado(mes, feira(), { custoEnergia: CUSTO_DA_PARTIDA }));
    const semEnergia = opcoesDeMinijogo(mes, MINIJOGOS).opcoes[1];
    expect(semEnergia.disponivel).toBe(false);
    expect(semEnergia.motivo).toMatch(/Sem energia: a partida custa 20 e resta 0/);
  });

  it("a descrição diz o custo de energia e que a recuperação só devolve o que o mês tirou", () => {
    const [mercado, feiraOpcao] = opcoesDeMinijogo(mesUm(), MINIJOGOS).opcoes;
    expect(mercado.descricao).toMatch(/sem custo de energia/);
    expect(feiraOpcao.descricao).toMatch(/20 de energia/);
    expect(feiraOpcao.descricao).toMatch(/devolve/);
  });
});

describe("estado vazio (critério 7)", () => {
  it("sem minijogos, a lista diz com clareza que ainda não há minijogos e que o mês pode ser fechado", () => {
    expect(opcoesDeMinijogo(mesUm(), [])).toEqual({ vazio: true, mensagem: MENSAGEM_SEM_MINIJOGOS, opcoes: [] });
    expect(MENSAGEM_SEM_MINIJOGOS).toMatch(/Ainda não há minijogos/);
    expect(MENSAGEM_SEM_MINIJOGOS).toMatch(/fechar o mês/);
    expect(opcoesDeMinijogo(mesUm(), MINIJOGOS).vazio).toBe(false);
  });
});

describe("decisões do fim do mês (critério 9)", () => {
  it("cada melhoria mostra preço, vantagem, a sobra para a comida à vista e o custo do parcelamento", () => {
    const mes = mesUm();
    const opcoes = opcoesDaCasa(mes);
    expect(opcoes.map((o) => o.id)).toEqual(CATALOGO_DA_CASA.map((m) => m.id));
    const horta = opcoes[0];
    expect(horta).toMatchObject({ comprada: false, precoCentavos: 18000 });
    expect(horta.vantagem).toMatch(/Verduras/);
    expect(horta.aVista).toMatchObject({ possivel: true, motivo: null, sobraDepoisCentavos: mes.saldoCentavos - 18000 });
    expect(horta.aVista.texto).toMatch(/sobram R\$ 1\.225,00 para a comida e o resto do mês/);
    expect(horta.parcelado).toMatchObject({ possivel: true, parcelaCentavos: 2578, jurosCentavos: 12934, totalCentavos: 30934 });
    expect(horta.parcelado.texto).toMatch(/12 parcelas de R\$ 25,78.*9,5% ao mês.*R\$ 129,34 de juros/);
  });

  it("avisa quando a compra à vista deixa menos que a cesta mínima para a comida, antes das compras", () => {
    const fogao = opcoesDaCasa(mesUm()).find((o) => o.id === "ancora-fogao");
    expect(fogao.aVista.sobraDepoisCentavos).toBeLessThan(cestaMinimaCentavos());
    expect(fogao.aVista.texto).toMatch(/menos que os R\$ 892,50 da cesta mínima/);
  });

  it("à vista sem saldo e melhoria que já está na casa ficam indisponíveis, com o motivo", () => {
    let mes = ok(comprarMelhoria(mesUm(), { id: "ancora-horta", forma: "a_vista" }));
    const opcoes = opcoesDaCasa(mes);
    expect(opcoes[0]).toMatchObject({ comprada: true, aVista: { possivel: false }, parcelado: { possivel: false } });
    expect(opcoes[0].aVista.motivo).toMatch(/Já está na casa/);
    const geladeira = opcoes.find((o) => o.id === "ancora-geladeira");
    expect(geladeira.aVista.possivel).toBe(false);
    expect(geladeira.aVista.motivo).toMatch(/O saldo .* não cobre o preço/);
    expect(geladeira.parcelado.possivel).toBe(true);
    mes = ok(aplicarImprevisto(mes, { descricao: "Conta extra.", valorCentavos: 200000 }));
    expect(opcoesDaCasa(mes)[1].aVista.motivo).toMatch(/não cobre/);
  });

  it("as linhas do balanço trazem situação, cartão, reserva, saúde, cesta e energia do mês seguinte", () => {
    let mes = ok(aplicarResultado(mesUm(), { ...compras(), variacaoDinheiroCentavos: -300000 }));
    mes = ok(aplicarResultado(mes, feira(), { custoEnergia: CUSTO_DA_PARTIDA }));
    const balanco = fecharMes(mes);
    const linhas = linhasDoBalanco(balanco);
    expect(linhas.titulo).toBe("Balanço do mês 1");
    expect(linhas.situacao).toBe(balanco.mensagemSituacao);
    const texto = JSON.stringify(linhas.grupos);
    expect(linhas.grupos.map((g) => g.titulo)).toEqual(["Dinheiro", "Cartão", "Reserva de emergência", "Saúde", "Energia do mês que vem"]);
    expect(texto).toMatch(/foram para o cartão/);
    expect(texto).toMatch(/15% de juros/);
    expect(texto).toMatch(/Cesta comprada/);
    expect(texto).toMatch(/4 partidas|5 partidas|3 partidas/);
  });

  it("no mês sem comida, o balanço explica a saúde que a cesta tirou", () => {
    const linhas = linhasDoBalanco(fecharMes(mesUm()));
    expect(JSON.stringify(linhas.grupos)).toMatch(/abaixo dos R\$ 892,50.*-10/);
    expect(JSON.stringify(linhas.grupos)).toMatch(/cartão está em dia/);
  });

  it("o anúncio do mês resume saldo, saúde e energia", () => {
    expect(anuncioDoMes(mesUm())).toBe("Mês 1: saldo R$ 1.405,00, saúde 60 (regular), energia 100.");
  });
});

describe("âncoras da casa (critério 13)", () => {
  it("seis âncoras: a porta e as cinco melhorias, com o id do catálogo", () => {
    expect(ANCORAS_DA_CASA.map((a) => a.id)).toEqual(["ancora-porta", ...CATALOGO_DA_CASA.map((m) => m.id)]);
    for (const a of ANCORAS_DA_CASA) {
      expect(a.nome.trim()).not.toBe("");
      expect(Number.isFinite(a.posicao.x) && Number.isFinite(a.posicao.z)).toBe(true);
    }
    expect(Object.isFrozen(ANCORAS_DA_CASA[0])).toBe(true);
  });

  it("diz quais melhorias já estão na casa; a porta sempre está", () => {
    const ancoras = ancorasDaCasa(["ancora-fogao"]);
    expect(ancoras.filter((a) => a.presente).map((a) => a.id)).toEqual(["ancora-porta", "ancora-fogao"]);
    expect(ancoras.find((a) => a.id === "ancora-fogao").rotulo).toMatch(/Fogão.*na casa/);
    expect(ancoras.find((a) => a.id === "ancora-mesa").rotulo).toMatch(/ainda não/);
  });
});

describe("espaço da dica (critério 19)", () => {
  it("a casa e o balanço têm uma dica curta com a fonte escrita", () => {
    for (const dica of [DICAS_PROVISORIAS.casa, DICAS_PROVISORIAS.balanco]) {
      expect(dica.texto.length).toBeGreaterThan(20);
      expect(dica.texto.length).toBeLessThanOrEqual(200);
      expect(dica.fonte.length).toBeGreaterThan(10);
    }
  });
});
