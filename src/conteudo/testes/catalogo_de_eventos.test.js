// Conteúdo 4: o arquivo real de eventos. Critérios 5, 7, 10, 11 e 13 do plano
// da etapa 4 (planos/concluidos/2026-12-11_etapa-4_eventos-e-precos.md): cobertura, os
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
import {
  NECESSIDADES,
  TEMAS_DOS_EVENTOS,
  URGENCIAS,
  URGENTES_NO_MAXIMO_PONTOS_BASE,
  bensIniciais,
  ehDeixarPassar,
  eventosPossiveis,
  sortearEvento,
  validarEventos,
} from "../regras/eventos.js";
import { licoesAplicadasNoResumo, verificarEventos } from "../regras/gate_conteudo.js";
import { EIXOS_DA_DOMINANCIA, custoCobrado, dominanciasDoEvento, dominanciasEntre, opcoesDoEvento, resumoDaOpcao, separarLicoes } from "../regras/resumo_dos_eventos.js";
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

  it("no máximo 40% dos eventos são urgentes, e todo urgente diz o motivo (saúde, quebra grave ou segurança) num tema em que ele vale", () => {
    const urgentes = EVENTOS.filter((e) => e.tipo === "urgente");
    expect(urgentes.length * 10000).toBeLessThanOrEqual(URGENTES_NO_MAXIMO_PONTOS_BASE * EVENTOS.length);
    // A regra mora na validação (por categoria), não numa lista de ids: aqui só se confere que o arquivo a segue.
    for (const e of urgentes) expect([e.id, URGENCIAS[e.urgencia]?.temas.includes(e.tema)]).toEqual([e.id, true]);
    for (const e of EVENTOS.filter((x) => x.tipo !== "urgente")) expect([e.id, e.urgencia]).toEqual([e.id, null]);
    expect(new Set(urgentes.map((e) => e.urgencia))).toEqual(new Set(Object.keys(URGENCIAS)));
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

  it("tem eventos bons: uma opção que dá dinheiro ou bem-estar sem tirar nada além de energia (e o cansaço dela)", () => {
    const declarados = (o) => [o.agora.bemEstar, o.aoLongoDoTempo?.bemEstar ?? 0, ...Object.values(o.necessidades).map((n) => n.solucao.bemEstar)];
    const boa = (o) => {
      const r = resumoDaOpcao(o);
      const necessidades = Object.values(r.necessidades).every((n) => n >= 0);
      const daBemEstar = declarados(o).some((b) => b > 0);
      return (r.totalCentavos < 0 || daBemEstar) && r.totalCentavos <= 0 && r.saude >= 0 && declarados(o).every((b) => b >= 0) && o.risco === null && necessidades;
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

  it("o carro parado (deixado sem conserto) não dispara os eventos do carro; a família dele anda de ônibus e pode pegar a greve", () => {
    const doCarro = EVENTOS.filter((e) => e.gatilho.bens.some((g) => g.bem === "carro" && g.nivelMinimo >= 1)).map((e) => e.id);
    expect(doCarro).toEqual(["carro_quebrou", "pneu_furado", "revisao_atrasada", "freio_chiando"]);
    const pedido = { dificuldade: "normal", bens: bensIniciais("normal"), mes: 1 };
    const andando = eventosPossiveis(EVENTOS, pedido).map((e) => e.id);
    const parado = eventosPossiveis(EVENTOS, { ...pedido, parados: ["carro"] }).map((e) => e.id);
    for (const id of doCarro) expect([id, andando.includes(id), parado.includes(id)]).toEqual([id, true, false]);
    for (const id of ["greve_de_onibus", "bicicleta_usada"]) expect([id, andando.includes(id), parado.includes(id)]).toEqual([id, false, true]);
    expect(sortearEvento(EVENTOS, { ...pedido, parados: ["carro"], semente: 3 })).not.toBeNull();
    for (let semente = 0; semente < 200; semente += 1) expect(doCarro).not.toContain(sortearEvento(EVENTOS, { ...pedido, parados: ["carro"], semente }).id);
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
  // [evento, opção, onde (agora ou risco), bem, serviço ou nível, fração do preço em %]
  const REPETIDOS = [
    ["carro_quebrou", "mecanico", "agora", "carro", "conserto"],
    ["carro_quebrou", "mecanico_barato", "agora", "carro", "conserto_barato"],
    ["revisao_atrasada", "revisao_completa", "agora", "carro", "revisao"],
    ["revisao_atrasada", "so_o_oleo", "risco", "carro", "conserto"],
    ["pneu_furado", "pneu_novo", "agora", "carro", "pneu"],
    ["pneu_furado", "borracheiro", "risco", "carro", "pneu"],
    ["pneu_furado", "estepe", "risco", "carro", "pneu"],
    ["freio_chiando", "trocar_pastilhas", "agora", "carro", "freio"],
    ["geladeira_barulho", "chamar_tecnico", "agora", "geladeira", "ajuste"],
    ["geladeira_barulho", "chamar_tecnico", "risco", "geladeira", "conserto"],
    ["geladeira_barulho", "geladeira_nova", "agora", "geladeira", 2],
    ["geladeira_quebrou", "consertar", "agora", "geladeira", "conserto"],
    ["geladeira_quebrou", "consertar", "risco", "geladeira", "conserto"],
    ["geladeira_quebrou", "geladeira_nova", "agora", "geladeira", 2],
    ["maquina_parou", "consertar", "agora", "maquina_de_lavar", "conserto"],
    ["cheiro_de_gas", "trocar_mangueira", "agora", "fogao", "mangueira"],
    ["cheiro_de_gas", "trocar_mangueira", "risco", "fogao", "revisao"],
    ["cheiro_de_gas", "revisar_fogao", "agora", "fogao", "revisao"],
    ["colchao_em_promocao", "comprar", "agora", "cama", 2, 70],
  ];
  const doBem = (bem, qual, fracao = 100) =>
    typeof qual === "number"
      ? { custoCentavos: (precoDoNivel(BENS, bem, qual) * fracao) / 100, escala: "tabela" }
      : { custoCentavos: servicoDoBem(BENS, bem, qual).precoCentavos, escala: servicoDoBem(BENS, bem, qual).escala };

  it("repetem o preço e a escala do catálogo dos bens", () => {
    for (const [e, o, onde, bem, qual, fracao] of REPETIDOS) {
      const parcela = daOpcao(e, o)[onde];
      expect([e, o, onde, { custoCentavos: parcela.custoCentavos, escala: parcela.escala }]).toEqual([e, o, onde, doBem(bem, qual, fracao)]);
    }
  });

  it("toda opção cuja origem cita o catálogo dos bens está na lista conferida, pelo id", () => {
    const citam = EVENTOS.flatMap((e) => e.opcoes.filter((o) => o.origem?.descricao.includes("catálogo dos bens")).map((o) => `${e.id}.${o.id}`));
    const conferidas = new Set(REPETIDOS.map(([e, o]) => `${e}.${o}`));
    // O carro e o pneu com o risco somado ao guincho e ao serviço: conferidos à parte, abaixo.
    const aParte = ["carro_quebrou.deixar_parado", "freio_chiando.pastilha_barata"];
    expect(citam.filter((id) => !conferidas.has(id) && !aParte.includes(id))).toEqual([]);
    expect(daOpcao("carro_quebrou", "mecanico_barato").risco.custoCentavos).toBe(servico("carro", "conserto") + 15000);
    expect(daOpcao("freio_chiando", "pastilha_barata").risco.custoCentavos).toBe(servico("carro", "freio") + 20000);
    expect(daOpcao("carro_quebrou", "deixar_parado").necessidades.trabalho.solucao.custoCentavos).toBe(11 * PASSAGEM - servico("carro", "combustivel") / 4);
  });

  it("o preço de loja (tabela) é igual nas três dificuldades e, na semana do evento, é o preço cheio; o conserto (imprevisto) pesa", () => {
    const nova = daOpcao("geladeira_quebrou", "geladeira_nova");
    // A semana do evento mostra o preço de loja inteiro; a luz economizada vem à parte, a partir do mês seguinte.
    expect(DIFICULDADES_IDS.map((d) => resumoDaOpcao(nova, { dificuldade: d }).imediatoCentavos)).toEqual([249900, 249900, 249900]);
    expect(resumoDaOpcao(nova).repetidoCentavos).toBe(-3000 * 5);
    expect(DIFICULDADES_IDS.map((d) => custoCobrado(daOpcao("colchao_em_promocao", "comprar").agora, d))).toEqual([59500, 59500, 59500]);
    expect(DIFICULDADES_IDS.map((d) => custoCobrado(daOpcao("geladeira_quebrou", "consertar").agora, d))).toEqual([33750, 45000, 56250]);
    expect(DIFICULDADES_IDS.map((d) => custoCobrado(daOpcao("pneu_furado", "pneu_novo").agora, d))).toEqual([38000, 38000, 38000]);
    const promocao = daOpcao("promocao_relampago", "seis_meses");
    expect(DIFICULDADES_IDS.map((d) => resumoDaOpcao(promocao, { dificuldade: d }).imediatoCentavos)).toEqual([30000, 30000, 30000]);
    expect(DIFICULDADES_IDS.map((d) => resumoDaOpcao(promocao, { dificuldade: d }).totalCentavos)).toEqual([-5000, -5000, -5000]);
  });

  it("a hora extra paga pela renda da dificuldade, não por um valor fixo", () => {
    const sabado = daOpcao("hora_extra", "sabado_inteiro");
    expect(sabado.agora).toMatchObject({ custoCentavos: 0, horasExtras: 8 });
    expect(DIFICULDADES_IDS.map((d) => resumoDaOpcao(sabado, { dificuldade: d }).totalCentavos)).toEqual([-20727, -16364, -14182]);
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
    expect(DIFICULDADES_IDS.map((d) => resumoDaOpcao(daOpcao("gripe_forte", "faltar"), { dificuldade: d }).totalCentavos)).toEqual([25333, 20000, 17333]);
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
  const nome = (e, p) => `${e.id}: ${p.dominante} > ${p.dominada}`;

  it("nenhum par dominante pelo resumo em nenhuma dificuldade, fora as lições marcadas para o resumo; o gate imprime as lições aplicadas", () => {
    for (const dificuldade of DIFICULDADES_IDS) {
      const pares = EVENTOS.flatMap((e) => dominanciasDoEvento(e, EVENTOS, { dificuldade }).contam.map((p) => nome(e, p)));
      expect([dificuldade, pares]).toEqual([dificuldade, []]);
    }
    const aplicadas = licoesAplicadasNoResumo(EVENTOS);
    console.info(`Lições aplicadas pelo gate do resumo (${aplicadas.length}):\n${aplicadas.join("\n")}`);
    expect(aplicadas).toEqual(DIFICULDADES_IDS.map((d) => `greve_de_onibus: aplicativo > ignorar (${d}, resumo)`));
  });

  it("só a greve tem lição no resumo; as outras valem só no robô, na dificuldade e na família que dizem", () => {
    const noResumo = EVENTOS.flatMap((e) => e.licoes.filter((l) => l.licao.medidas.includes("resumo")).map((l) => nome(e, l)));
    expect(noResumo).toEqual(["greve_de_onibus: aplicativo > ignorar"]);
    const eventosComLicao = EVENTOS.filter((e) => e.licoes.length > 0).map((e) => e.id);
    expect(eventosComLicao).toEqual([
      "pneu_furado",
      "geladeira_quebrou",
      "cano_estourou",
      "dor_de_dente",
      "gripe_forte",
      "geladeira_barulho",
      "portao_emperrado",
      "mofo_na_parede",
      "aniversario_crianca",
      "greve_de_onibus",
      "reuniao_escola",
      "visita_da_tia",
      "promocao_relampago",
      "colchao_em_promocao",
      "leve_tres_pague_dois",
    ]);
  });

  it("carro, freio e gás não têm lição; a do pneu vale só na normal, com a família que compra a cesta inteira", () => {
    for (const id of ["carro_quebrou", "freio_chiando", "cheiro_de_gas", "revisao_atrasada"]) expect([id, evento(id).licoes]).toEqual([id, []]);
    expect(evento("pneu_furado").licoes.map((l) => [l.dominante, l.dominada, l.licao.dificuldades, l.licao.medidas])).toEqual([
      ["estepe", "pneu_novo", ["normal"], ["robo_que_nao_corta"]],
      ["estepe", "borracheiro", ["normal"], ["robo_que_reage", "robo_que_nao_corta"]],
    ]);
  });

  it("a lição de um par não cobre o resumo: a mutação do bolo com bem-estar 5 é barrada pelo gate", () => {
    const mutado = JSON.parse(JSON.stringify(dadosDosEventos));
    mutado.eventos.find((e) => e.id === "aniversario_crianca").opcoes.find((o) => o.id === "bolo_simples").agora.bemEstar = 5;
    const erros = verificarEventos(mutado, BENS).join("\n");
    for (const dificuldade of DIFICULDADES_IDS) expect(erros).toContain(`a opção "bolo_simples" domina "festa_em_casa" na dificuldade ${dificuldade}`);
  });

  it("nos urgentes e leves, nenhum par depende só da energia no resumo, nas três dificuldades", () => {
    const semEnergia = EIXOS_DA_DOMINANCIA.filter(([eixo]) => eixo !== "energia");
    for (const dificuldade of DIFICULDADES_IDS) {
      const soEnergia = EVENTOS.filter((e) => e.tipo !== "oportunidade").flatMap((e) => {
        const resumos = Object.fromEntries(opcoesDoEvento(e, EVENTOS, { dificuldade }).map((o) => [o.id, resumoDaOpcao(o, { dificuldade })]));
        return separarLicoes(e, dominanciasEntre(resumos, semEnergia), { dificuldade, medida: "resumo" }).contam.map((p) => nome(e, p));
      });
      expect([dificuldade, soEnergia]).toEqual([dificuldade, []]);
    }
  });
});

describe("leitura para o núcleo (critério 11)", () => {
  it("entrega os catálogos validados e congelados e as funções puras", () => {
    expect(catalogo.CATALOGO_DE_BENS).toEqual(BENS);
    expect(catalogo.CATALOGO_DE_EVENTOS).toEqual(VALIDACAO.valor);
    expect(Object.isFrozen(catalogo.CATALOGO_DE_EVENTOS.eventos[0].opcoes[0])).toBe(true);
    const funcoes = ["eventosPossiveis", "sortearEvento", "bensIniciais", "resumoDaOpcao", "custoCobrado", "custoComIntensidade", "custoComPiora", "custoDaFalta", "dominanciasDoEvento", "opcaoDeIgnorar", "opcoesDoEvento", "precoDoNivel", "servicoDoBem", "encaixesDoBem", "energiaDaSemana", "ganhoDaHoraExtra", "semanasDePiora", "valoresDoMesDaFamilia"];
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
