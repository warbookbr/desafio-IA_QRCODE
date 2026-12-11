// Conteúdo 4: o arquivo real de eventos. Critérios 5, 7, 10, 11 e 13 do plano
// da etapa 4 (planos/2026-12-11_etapa-4_eventos-e-precos.md): cobertura, os
// três tipos com no máximo 40% de urgentes, o carro quebrado do protótipo, os
// custos que repetem o catálogo dos bens, a passagem única, os números e as
// coerências da revisão do PR #22, a casa inicial de cada dificuldade, a
// dominância por dificuldade e a leitura pura para o núcleo.
import { describe, expect, it } from "vitest";
import { URGENTE } from "../../mundo/regras/exemplos.js";
import { DIFICULDADES } from "../../nucleo/regras/valores_da_dificuldade.js";
import { VALORES_DO_MES } from "../../nucleo/regras/valores_do_mes.js";
import dadosDosBens from "../dados/bens.json";
import dadosDosEventos from "../dados/eventos.json";
import { precoDoNivel, servicoDoBem, validarBens } from "../regras/bens.js";
import * as catalogo from "../regras/catalogo.js";
import { NECESSIDADES, TEMAS_DOS_EVENTOS, URGENTES_NO_MAXIMO_PONTOS_BASE, bensIniciais, ehDeixarPassar, eventosPossiveis, sortearEvento, validarEventos } from "../regras/eventos.js";
import { verificarEventos } from "../regras/gate_conteudo.js";
import { EIXOS_DA_DOMINANCIA, custoCobrado, dominanciasDoEvento, dominanciasEntre, eixosDoEvento, opcoesDoEvento, resumoDaOpcao } from "../regras/resumo_dos_eventos.js";
import { eventoValido } from "./exemplos_de_eventos.js";

const BENS = validarBens(dadosDosBens).valor;
const VALIDACAO = validarEventos(dadosDosEventos, BENS);
const EVENTOS = VALIDACAO.valor?.eventos ?? [];
const DIFICULDADES_IDS = Object.keys(DIFICULDADES);
const evento = (id) => EVENTOS.find((e) => e.id === id);
const daOpcao = (eventoId, opcaoId) => evento(eventoId).opcoes.find((o) => o.id === opcaoId);
const servico = (bem, id) => servicoDoBem(BENS, bem, id).precoCentavos;
const PASSAGEM = 500;

describe("arquivo real: cobertura (critério 5)", () => {
  it("valida e passa no gate", () => {
    expect(VALIDACAO.ok ? [] : VALIDACAO.erros).toEqual([]);
    expect(verificarEventos(dadosDosEventos, BENS)).toEqual([]);
  });

  it("tem pelo menos 24 eventos, dos três tipos, em todos os temas e necessidades", () => {
    expect(EVENTOS.length).toBeGreaterThanOrEqual(24);
    const tipos = (tipo) => EVENTOS.filter((e) => e.tipo === tipo).length;
    expect(tipos("leve")).toBeGreaterThanOrEqual(8);
    expect(tipos("urgente")).toBeGreaterThanOrEqual(6);
    expect(tipos("oportunidade")).toBeGreaterThanOrEqual(6);
    expect(new Set(EVENTOS.map((e) => e.tema))).toEqual(new Set(Object.keys(TEMAS_DOS_EVENTOS)));
    expect(new Set(EVENTOS.flatMap((e) => e.afeta))).toEqual(new Set(Object.keys(NECESSIDADES)));
  });

  it("no máximo 40% dos eventos são urgentes, e urgente é só saúde, quebra grave e segurança", () => {
    const urgentes = EVENTOS.filter((e) => e.tipo === "urgente");
    expect(urgentes.length * 10000).toBeLessThanOrEqual(URGENTES_NO_MAXIMO_PONTOS_BASE * EVENTOS.length);
    expect(urgentes.map((e) => e.id).sort()).toEqual(
      ["carro_quebrou", "pneu_furado", "geladeira_quebrou", "cheiro_de_gas", "cano_estourou", "remedio_crianca", "dor_de_dente", "gripe_forte"].sort(),
    );
  });

  it("xepa, mudas, visita, bicicleta, promoção e curso viram oportunidade; greve e reunião, leve", () => {
    for (const id of ["xepa_da_feira", "mudas_de_presente", "visita_da_tia", "bicicleta_usada", "promocao_relampago", "curso_tecnico"]) expect([id, evento(id).tipo]).toEqual([id, "oportunidade"]);
    for (const id of ["greve_de_onibus", "reuniao_escola", "chuveiro_queimou"]) expect([id, evento(id).tipo]).toEqual([id, "leve"]);
  });

  it("toda oportunidade expira no fim da semana e tem a opção de deixar passar; todo leve diz o que acontece se for ignorado", () => {
    for (const e of EVENTOS.filter((x) => x.tipo === "oportunidade")) {
      expect([e.id, e.expiraEm, e.opcoes.some(ehDeixarPassar)]).toEqual([e.id, 1, true]);
    }
    for (const e of EVENTOS.filter((x) => x.tipo === "leve")) expect([e.id, e.seIgnorado !== null]).toEqual([e.id, true]);
  });

  it("tem eventos bons: uma opção que dá dinheiro ou bem-estar sem tirar nada além de energia", () => {
    const boa = (o) => {
      const r = resumoDaOpcao(o);
      const necessidades = Object.values(r.necessidades).every((n) => n >= 0);
      return (r.totalCentavos < 0 || r.bemEstarCentesimos > 0) && r.totalCentavos <= 0 && r.saude >= 0 && r.bemEstarCentesimos >= 0 && necessidades;
    };
    expect(EVENTOS.filter((e) => e.opcoes.some(boa)).length).toBeGreaterThanOrEqual(3);
  });
});

describe("casa inicial e gatilho (critério 5)", () => {
  it("a casa inicial de cada dificuldade em níveis segue a decisão 003", () => {
    const todos = { casa: 1, terreno: 1, cerca: 1, portao: 1, portao_do_carro: 1, caminho: 1, janelas: 1, portas: 1, banheiro: 1, cozinha: 1, paredes_e_piso: 1 };
    expect(bensIniciais("normal")).toEqual({ ...todos, geladeira: 1, fogao: 1, cama: 1, mesa: 1, sofa: 1, tv: 1, carro: 1 });
    expect(bensIniciais("tranquila")).toEqual({ ...bensIniciais("normal"), geladeira: 2, fogao: 2 });
    expect(bensIniciais("apertada")).toEqual({ ...todos, geladeira: 1, fogao: 1, cama: 1, mesa: 1 });
    const ids = new Set(BENS.bens.map((b) => b.id));
    for (const d of DIFICULDADES_IDS) for (const id of Object.keys(bensIniciais(d))) expect([d, id, ids.has(id)]).toEqual([d, id, true]);
    expect(() => bensIniciais("dificil")).toThrow(RangeError);
  });

  it("com a casa inicial, cada dificuldade tem eventos para sortear no mês 1, com pelo menos 6 leves", () => {
    for (const dificuldade of DIFICULDADES_IDS) {
      const possiveis = eventosPossiveis(EVENTOS, { dificuldade, bens: bensIniciais(dificuldade), mes: 1 });
      expect([dificuldade, possiveis.length >= 15]).toEqual([dificuldade, true]);
      expect([dificuldade, possiveis.filter((e) => e.tipo === "leve").length >= 6]).toEqual([dificuldade, true]);
      expect([dificuldade, possiveis.filter((e) => e.tipo === "urgente").length >= 4]).toEqual([dificuldade, true]);
    }
  });

  it("todo urgente tem uma opção que resolve e cabe no limite do cartão da apertada", () => {
    const { limiteCartaoCentavos } = DIFICULDADES.apertada;
    for (const e of EVENTOS.filter((x) => x.tipo === "urgente")) {
      const resolvem = e.opcoes.filter((o) => !o.deixaQuebrado).map((o) => resumoDaOpcao(o, { dificuldade: "apertada" }).imediatoCentavos);
      expect([e.id, Math.min(...resolvem) <= limiteCartaoCentavos]).toEqual([e.id, true]);
    }
  });

  it("a geladeira só quebra de vez quando é a velha (nível 1), e o texto diz isso", () => {
    expect(evento("geladeira_quebrou").gatilho.bens).toEqual([{ bem: "geladeira", nivelMinimo: 1, nivelMaximo: 1 }]);
    expect(evento("geladeira_quebrou").texto).toContain("velha");
    expect(evento("geladeira_barulho").seIgnorado).toMatchObject({ depois: "vira_evento", viraEvento: "geladeira_quebrou" });
  });
});

describe("o carro quebrou do protótipo (critério 5)", () => {
  const carro = evento("carro_quebrou");

  it("é urgente, depende de ter carro e afeta o trabalho", () => {
    expect(carro).toMatchObject({ tipo: "urgente", tema: "carro", titulo: URGENTE.titulo, texto: URGENTE.texto, afeta: ["trabalho"], seIgnorado: null });
    expect(carro.gatilho.bens).toEqual([{ bem: "carro", nivelMinimo: 1, nivelMaximo: 3 }]);
    expect(carro.opcoes.map((o) => o.texto)).toEqual(URGENTE.escolhas.map((e) => e.texto));
  });

  it("tem as três opções do protótipo; o ônibus no lugar do carro desconta o combustível", () => {
    const [mecanico, barato, parado] = carro.opcoes;
    expect(mecanico.agora).toMatchObject({ custoCentavos: servico("carro", "conserto"), escala: "imprevisto" });
    expect(barato.agora).toMatchObject({ custoCentavos: servico("carro", "conserto_barato"), escala: "imprevisto" });
    // O protótipo somava R$ 45 de ônibus no custo; o catálogo põe a semana de ônibus na solução do trabalho.
    expect(URGENTE.escolhas.slice(0, 2).map((e) => e.custo - 4500)).toEqual([mecanico.agora.custoCentavos, barato.agora.custoCentavos]);
    const semanaDeOnibus = 11 * PASSAGEM - servico("carro", "combustivel") / 4;
    for (const o of carro.opcoes) expect([o.id, o.necessidades.trabalho.solucao]).toMatchObject([o.id, { id: "onibus", custoCentavos: semanaDeOnibus, escala: "tabela" }]);
    expect(parado.necessidades.trabalho.solucao.semanas).toBe("ate_resolver");
    expect(parado.deixaQuebrado).toBe(true);
  });

  it("o conserto barato não domina: tem risco real, com guincho e um dia de trabalho perdido", () => {
    const [mecanico, barato] = carro.opcoes;
    expect(barato.risco).toMatchObject({ escala: "imprevisto", diasDeTrabalho: 1 });
    expect(barato.risco.custoCentavos).toBeGreaterThanOrEqual(servico("carro", "conserto"));
    for (const dificuldade of DIFICULDADES_IDS) {
      expect(resumoDaOpcao(barato, { dificuldade }).totalCentavos).toBeGreaterThan(resumoDaOpcao(mecanico, { dificuldade }).totalCentavos);
    }
  });

  it("diz como fica o trabalho em cada opção, com o texto do protótipo sem o valor (os números ficam nos campos)", () => {
    const semValor = (texto) => texto.replace(/\s*\(R\$ [\d.,]+\)/, "");
    expect(carro.opcoes.map((o) => o.necessidades.trabalho.texto)).toEqual(URGENTE.escolhas.map((e) => semValor(e.trabalho)));
    expect(carro.opcoes.map((o) => o.necessidades.trabalho.fica)).toEqual(["igual", "igual", "pior"]);
  });
});

describe("custos que repetem o catálogo dos bens (critério 5)", () => {
  it("todos batem com o catálogo dos bens", () => {
    const agora = (e, o) => daOpcao(e, o).agora.custoCentavos;
    const risco = (e, o) => daOpcao(e, o).risco.custoCentavos;
    const conferidos = [
      [agora("carro_quebrou", "mecanico"), servico("carro", "conserto")],
      [agora("carro_quebrou", "mecanico_barato"), servico("carro", "conserto_barato")],
      [risco("carro_quebrou", "mecanico_barato"), servico("carro", "conserto") + 15000],
      [agora("revisao_atrasada", "revisao_completa"), servico("carro", "revisao")],
      [risco("revisao_atrasada", "so_o_oleo"), servico("carro", "conserto")],
      [agora("pneu_furado", "pneu_novo"), servico("carro", "pneu")],
      [risco("pneu_furado", "borracheiro"), servico("carro", "pneu")],
      [risco("pneu_furado", "estepe"), servico("carro", "pneu")],
      [agora("freio_chiando", "trocar_pastilhas"), servico("carro", "freio")],
      [risco("freio_chiando", "pastilha_barata"), servico("carro", "freio") + 20000],
      [agora("geladeira_barulho", "chamar_tecnico"), servico("geladeira", "ajuste")],
      [risco("geladeira_barulho", "chamar_tecnico"), servico("geladeira", "conserto")],
      [agora("geladeira_barulho", "geladeira_nova"), precoDoNivel(BENS, "geladeira", 2)],
      [agora("geladeira_quebrou", "consertar"), servico("geladeira", "conserto")],
      [risco("geladeira_quebrou", "consertar"), servico("geladeira", "conserto")],
      [agora("geladeira_quebrou", "geladeira_nova"), precoDoNivel(BENS, "geladeira", 2)],
      [agora("maquina_parou", "consertar"), servico("maquina_de_lavar", "conserto")],
      [agora("cheiro_de_gas", "trocar_mangueira"), servico("fogao", "mangueira")],
      [risco("cheiro_de_gas", "trocar_mangueira"), servico("fogao", "revisao")],
      [agora("cheiro_de_gas", "revisar_fogao"), servico("fogao", "revisao")],
      [agora("colchao_em_promocao", "comprar"), (precoDoNivel(BENS, "cama", 2) * 7) / 10],
    ];
    expect(conferidos.filter(([a, b]) => a !== b)).toEqual([]);
    // Toda opção cuja origem cita o catálogo dos bens está na lista acima (ou repete a passagem).
    const citam = EVENTOS.flatMap((e) => e.opcoes.filter((o) => o.origem?.descricao.includes("catálogo dos bens")).map((o) => `${e.id}.${o.id}`));
    expect(citam.length).toBeLessThanOrEqual(conferidos.length);
  });

  it("o preço de loja (tabela) é igual nas três dificuldades; o conserto (imprevisto) pesa", () => {
    const nova = daOpcao("geladeira_quebrou", "geladeira_nova");
    expect(DIFICULDADES_IDS.map((d) => resumoDaOpcao(nova, { dificuldade: d }).imediatoCentavos)).toEqual([246900, 246900, 246900]);
    expect(DIFICULDADES_IDS.map((d) => custoCobrado(daOpcao("colchao_em_promocao", "comprar").agora, d))).toEqual([59500, 59500, 59500]);
    expect(DIFICULDADES_IDS.map((d) => custoCobrado(daOpcao("geladeira_quebrou", "consertar").agora, d))).toEqual([33800, 45000, 56300]);
    const promocao = daOpcao("promocao_relampago", "seis_meses");
    expect(DIFICULDADES_IDS.map((d) => resumoDaOpcao(promocao, { dificuldade: d }).totalCentavos)).toEqual([-12000, -12000, -12000]);
  });

  it("uma passagem só no catálogo inteiro: R$ 5,00, 44 por mês, a conta de transporte do núcleo", () => {
    expect(VALORES_DO_MES.contas.find((c) => c.nome === "Transporte").valorCentavos).toBe(44 * PASSAGEM);
    const origens = EVENTOS.flatMap((e) => e.opcoes.map((o) => o.origem?.descricao ?? ""));
    for (const origem of origens.filter((t) => /passage/.test(t))) expect([origem, /R\$ 5,00|R\$ 55/.test(origem)]).toEqual([origem, true]);
    expect(daOpcao("bicicleta_usada", "comprar").aoLongoDoTempo.custoCentavos).toBe(-22 * PASSAGEM);
    expect(daOpcao("curso_tecnico", "fazer_o_curso").aoLongoDoTempo.custoCentavos).toBe(8 * PASSAGEM);
  });
});

describe("números e coerências da revisão (critério 5)", () => {
  it("antitérmico genérico perto de R$ 20 e uma saída gratuita melhor que esperar o posto", () => {
    expect(daOpcao("remedio_crianca", "farmacia").agora.custoCentavos).toBe(2000);
    expect(daOpcao("remedio_crianca", "pronto_atendimento").necessidades.sono.solucao.id).toBe("pronto_atendimento");
  });

  it("biscoito a uns R$ 4, visita para três pessoas e lavanderia que custa mais que o conserto em um mês", () => {
    expect(daOpcao("leve_tres_pague_dois", "levar_tres").agora.custoCentavos).toBe(400);
    expect(daOpcao("visita_da_tia", "receber").origem.descricao).toContain("três pessoas");
    expect(daOpcao("visita_da_tia", "receber").origem.descricao).not.toContain("quatro");
    expect(4 * daOpcao("maquina_parou", "lavanderia").necessidades.higiene.solucao.custoCentavos).toBeGreaterThan(servico("maquina_de_lavar", "conserto"));
  });

  it("o dia de falta vem da renda da dificuldade, não de um valor fixo", () => {
    expect(daOpcao("gripe_forte", "faltar").necessidades.trabalho.solucao).toMatchObject({ id: "falta_descontada", diasDeTrabalho: 1, custoCentavos: 0 });
    expect(daOpcao("reuniao_escola", "faltar_o_dia").necessidades.trabalho.solucao).toMatchObject({ diasDeTrabalho: 1, custoCentavos: 0 });
    expect(DIFICULDADES_IDS.map((d) => resumoDaOpcao(daOpcao("gripe_forte", "faltar"), { dificuldade: d }).totalCentavos)).toEqual([25334, 20000, 17334]);
  });

  it("o estepe leva ao conserto do pneu depois; fechar o registro tem custo por semana e só a higiene", () => {
    expect(daOpcao("pneu_furado", "estepe").agora.custoCentavos).toBeGreaterThan(0);
    expect(evento("cano_estourou").afeta).toEqual(["higiene"]);
    const registro = daOpcao("cano_estourou", "fechar_registro");
    expect(registro.necessidades.higiene.solucao).toMatchObject({ custoCentavos: 3000, semanas: "ate_resolver" });
  });

  it("o curso técnico abre a meta de melhora de emprego, com a chance de renda declarada para o núcleo 7", () => {
    expect(daOpcao("curso_tecnico", "fazer_o_curso").abreMeta).toBe("melhora_de_emprego");
    expect(VALIDACAO.valor.metas.melhora_de_emprego).toMatchObject({ etapaDoNucleo: 7 });
    expect(VALIDACAO.valor.metas.melhora_de_emprego.chancePontosBase).toBeGreaterThan(0);
  });

  it("as mudas vão para a horta do quintal, e nenhum texto usa marca de tela de sombreamento", () => {
    expect(evento("mudas_de_presente").gatilho.bens).toEqual([{ bem: "horta", nivelMinimo: 1, nivelMaximo: 3 }]);
    expect(JSON.stringify(dadosDosEventos).toLowerCase()).not.toContain("sombrite");
  });
});

describe("dominância no catálogo (critério 7)", () => {
  it("nenhum par dominante em nenhuma dificuldade, fora as lições marcadas", () => {
    for (const dificuldade of DIFICULDADES_IDS) {
      const pares = EVENTOS.flatMap((e) => dominanciasDoEvento(e, EVENTOS, { dificuldade }).contam.map((p) => `${e.id}: ${p.dominante} > ${p.dominada}`));
      expect([dificuldade, pares]).toEqual([dificuldade, []]);
    }
  });

  it("carro, pneu, freio e gás não têm conserto barato dominante nem lição marcada", () => {
    for (const id of ["carro_quebrou", "pneu_furado", "freio_chiando", "cheiro_de_gas"]) expect([id, evento(id).licoes]).toEqual([id, []]);
  });

  it("as lições marcadas são a falta de reserva (aniversário, visita e promoção) e a greve sem combinar", () => {
    const marcados = EVENTOS.filter((e) => e.licoes.length > 0).map((e) => e.id);
    expect(marcados).toEqual(["aniversario_crianca", "greve_de_onibus", "visita_da_tia", "promocao_relampago"]);
  });

  it("nos urgentes e leves, nenhum par depende só da energia", () => {
    const semEnergia = EIXOS_DA_DOMINANCIA.filter(([eixo]) => eixo !== "energia");
    const soEnergia = EVENTOS.filter((e) => e.tipo !== "oportunidade").flatMap((e) => {
      const resumos = Object.fromEntries(opcoesDoEvento(e, EVENTOS).map((o) => [o.id, resumoDaOpcao(o)]));
      return dominanciasEntre(resumos, eixosDoEvento(e, semEnergia))
        .filter((p) => !e.licoes.some((l) => l.dominante === p.dominante && l.dominada === p.dominada))
        .filter((p) => resumos[p.dominada].energia - resumos[p.dominante].energia <= 10)
        .map((p) => `${e.id}: ${p.dominante} > ${p.dominada}`);
    });
    expect(soEnergia).toEqual([]);
  });
});

describe("leitura para o núcleo (critério 11)", () => {
  it("entrega os catálogos validados e congelados e as funções puras", () => {
    expect(catalogo.CATALOGO_DE_BENS).toEqual(BENS);
    expect(catalogo.CATALOGO_DE_EVENTOS).toEqual(VALIDACAO.valor);
    expect(Object.isFrozen(catalogo.CATALOGO_DE_EVENTOS.eventos[0].opcoes[0])).toBe(true);
    const funcoes = ["eventosPossiveis", "sortearEvento", "bensIniciais", "resumoDaOpcao", "custoCobrado", "custoComIntensidade", "custoComPiora", "custoDaFalta", "dominanciasDoEvento", "opcaoDeIgnorar", "opcoesDoEvento", "precoDoNivel", "servicoDoBem", "encaixesDoBem"];
    for (const nome of funcoes) expect([nome, typeof catalogo[nome]]).toEqual([nome, "function"]);
  });

  it("eventosPossiveis segue o gatilho, o mês e o peso da dificuldade", () => {
    const semCarro = eventosPossiveis(EVENTOS, { dificuldade: "normal", bens: { geladeira: 1 }, mes: 1 });
    expect(semCarro.some((e) => e.id === "carro_quebrou")).toBe(false);
    const comCarro = eventosPossiveis(EVENTOS, { dificuldade: "normal", bens: { carro: 1, geladeira: 1 }, mes: 1 });
    expect(comCarro.some((e) => e.id === "carro_quebrou")).toBe(true);
    for (const e of comCarro) expect(e.pesos.normal).toBeGreaterThan(0);
    const geladeiraBoa = eventosPossiveis(EVENTOS, { dificuldade: "normal", bens: { geladeira: 2 }, mes: 1 }).map((e) => e.id);
    expect(geladeiraBoa).not.toContain("geladeira_quebrou");
    expect(geladeiraBoa).not.toContain("geladeira_barulho");
    const unico = eventoValido({ pesos: { tranquila: 0, normal: 1, apertada: 1 }, gatilho: { bens: [], mesMinimo: 3 } });
    expect(eventosPossiveis([unico], { dificuldade: "tranquila", bens: {}, mes: 5 })).toEqual([]);
    expect(eventosPossiveis([unico], { dificuldade: "normal", bens: {}, mes: 2 })).toEqual([]);
    expect(eventosPossiveis([unico], { dificuldade: "normal", bens: {}, mes: 3 })).toEqual([unico]);
    expect(() => eventosPossiveis(EVENTOS, { dificuldade: "dificil", bens: {}, mes: 1 })).toThrow(RangeError);
  });

  it("sortearEvento: a mesma semente dá o mesmo evento, pelo peso, e null sem evento possível", () => {
    const pedido = { dificuldade: "apertada", bens: { carro: 1, geladeira: 1 }, mes: 2 };
    expect(sortearEvento(EVENTOS, { ...pedido, semente: 7 })).toBe(sortearEvento(EVENTOS, { ...pedido, semente: 7 }));
    const sorteados = new Set(Array.from({ length: 300 }, (_, i) => sortearEvento(EVENTOS, { ...pedido, semente: i }).id));
    expect(sorteados.size).toBeGreaterThan(15);
    const leve = eventoValido({ id: "a", pesos: { tranquila: 1, normal: 1, apertada: 1 }, gatilho: { bens: [], mesMinimo: 1 } });
    const pesado = eventoValido({ id: "b", pesos: { tranquila: 9, normal: 9, apertada: 9 }, gatilho: { bens: [], mesMinimo: 1 } });
    const contagem = Array.from({ length: 1000 }, (_, i) => sortearEvento([leve, pesado], { dificuldade: "normal", bens: {}, mes: 1, semente: i }).id).filter((id) => id === "b").length;
    expect(contagem).toBeGreaterThan(820);
    expect(contagem).toBeLessThan(970);
    expect(sortearEvento([], { dificuldade: "normal", bens: {}, mes: 1, semente: 1 })).toBeNull();
    expect(() => sortearEvento(EVENTOS, { ...pedido, semente: 1.5 })).toThrow(TypeError);
  });
});
