// Eval do núcleo para o executor dos evals (tools/evals.mjs): adaptador fino
// sobre os robôs do mês, sem regra nem robô novo. Joga os três robôs por seis
// meses em 50 sementes (a partir da semente da rodada), sem e com dívida no
// cartão, como testes/robos_do_mes.test.js, e mede os mesmos invariantes.
//
// Os limites não dependem dos valores do mês (que o núcleo pode corrigir):
// contagens de meses fora do comportamento de cada robô (máximo 0), frações de
// partidas (mínimo 1) e margens em fração da renda ou em pontos de saúde,
// escolhidas com folga sobre o valor de hoje mas apertadas o bastante para
// barrar um robô quebrado (o teste tests/unidade/evals.test.js aplica as
// mutações que o teste dos robôs barra e exige que a conferência reprove).
// Patrimônio e saúde médios entram sem limite, só para acompanhar a evolução.
//
// A casa (núcleo 4) entra com as métricas robustas do eval da casa
// (testes/robos_da_casa.test.js): o apressado e o paciente por 24 meses, sem
// e com o imprevisto do mês 6, com limites na metade do valor de hoje ou em
// fração de partidas (mínimo 1). Com o equilíbrio da saúde (núcleo 5), a
// saúde da casa também tem limite: o paciente à frente do apressado no mês 12,
// o bônus de saúde da casa que o paciente recebe e a saúde que a cesta tira do
// apressado, na metade do valor de hoje. A saúde de cada um no mês 12 segue só
// acompanhada. As dificuldades (núcleo 5) entram com métricas próprias, com o
// prefixo dificuldade_<id>_: a lição (quem guarda e planeja termina melhor) em
// cada uma, o aperto da apertada e a folga da tranquila.
import { ROBOS_DO_MES, jogarMeses, sortearMes, RESERVA_DO_POUPADOR_CENTAVOS, IMPREVISTO_DOS_ROBOS } from "./robos_do_mes.js";
import { ROBOS_DA_CASA } from "./robos_da_casa.js";
import { sementeDoMes } from "../regras/mes.js";

const SEMENTES = 50;
const MESES = 6;
const DIVIDA_CENTAVOS = 100000; // R$ 1.000,00 de dívida do cartão antes da primeira renda, como no teste dos robôs

const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;
const soma = (valores) => valores.reduce((a, b) => a + b, 0);
const fracao = (lista, condicao) => lista.filter(condicao).length / lista.length;
const contar = (lista, condicao) => lista.filter(condicao).length;
const centesimos = (valor) => Math.round(valor * 100) / 100;
const milesimos = (valor) => Math.round(valor * 1000) / 1000;

/** Joga cada robô em todas as sementes: { nome: [balanços de cada partida] }. */
function jogarTodos(semente, opcoes) {
  return Object.fromEntries(
    Object.entries(ROBOS_DO_MES).map(([nome, robo]) => [
      nome,
      Array.from({ length: SEMENTES }, (_, i) => jogarMeses(robo, { semente: semente + i, meses: MESES, ...opcoes })),
    ]),
  );
}

const MESES_DA_CASA = 24;
const MES_DO_IMPREVISTO_DA_CASA = 6;

/** Métricas da casa: o apressado (casa toda no cartão no mês 1) contra o paciente (junta e compra à vista). */
function metricasDaCasa(semente, renda) {
  const jogar = (robo, opcoes) => Array.from({ length: SEMENTES }, (_, i) => jogarMeses(robo, { semente: semente + i, meses: MESES_DA_CASA, ...opcoes }));
  const normal = { apressado: jogar(ROBOS_DA_CASA.apressado, {}), paciente: jogar(ROBOS_DA_CASA.paciente, {}) };
  const comImprevisto = jogar(ROBOS_DA_CASA.paciente, { imprevistos: { [MES_DO_IMPREVISTO_DA_CASA]: IMPREVISTO_DOS_ROBOS } });
  const juros = (bs) => soma(bs.map((b) => b.jurosCartaoCentavos + b.jurosParceladoCentavos + b.jurosDaCasaCentavos));
  const parcelado = (bs) => soma(bs.flatMap((b) => b.melhoriasCompradas).filter((c) => c.forma === "parcelado").map((c) => c.precoCentavos));
  const jurosSobrePreco = normal.apressado.map((bs) => (parcelado(bs) === 0 ? 0 : juros(bs) / parcelado(bs)));
  const cesta = (bs) => media(bs.slice(0, 12).map((b) => Number(b.resumos.find((r) => r.includes("cesta"))?.match(/(\d+)%/)?.[1] ?? 0)));
  const comACasa = (bs) => bs.at(-1).patrimonioCentavos + bs.at(-1).valorDasMelhoriasCentavos;
  const usouCartao = (bs) => bs.some((b) => juros([b]) + b.foiParaOCartaoCentavos + b.parceladoCentavos + b.parceladoDaCasaCentavos > 0);
  const saude12 = (nome) => centesimos(media(normal[nome].map((bs) => bs[11].saudeFinal)));
  const bonusDaCasa = (bs) => soma(bs.map((b) => b.vantagensDaCasa.saude));
  const perdidaPelaCesta = (bs) => -soma(bs.map((b) => b.cestaDoMes.saude));
  return {
    casa_apressado_juros_sobre_preco_minimo: {
      valor: milesimos(Math.min(...jurosSobrePreco)),
      // Hoje perto de 0,72 (12 parcelas a 9,5% ao mês); o mínimo é a metade.
      minimo: 0.36,
      melhor: "maior",
      descricao: "Menor razão, entre as sementes, entre os juros que o apressado paga em 24 meses e o preço das melhorias que parcelou.",
    },
    casa_paciente_sem_cartao_fracao: {
      valor: fracao([...normal.paciente, ...comImprevisto], (bs) => !usouCartao(bs)),
      minimo: 1,
      melhor: "maior",
      descricao: "Partidas (sem e com o imprevisto do mês 6) em que o paciente nunca usa o cartão em 24 meses.",
    },
    casa_reserva_do_paciente_cobre_imprevisto_fracao: {
      valor: fracao(comImprevisto, (bs) => bs[MES_DO_IMPREVISTO_DA_CASA - 1].foiParaOCartaoCentavos === 0 && bs[MES_DO_IMPREVISTO_DA_CASA - 1].reservaCobriuCentavos > 0),
      minimo: 1,
      melhor: "maior",
      descricao: "Partidas em que a reserva do paciente cobre o imprevisto de R$ 600,00 do mês 6 sem ir para o cartão.",
    },
    casa_cesta_paciente_menos_apressado: {
      valor: centesimos(media(normal.paciente.map(cesta)) - media(normal.apressado.map(cesta))),
      // Hoje perto de 24 pontos (81% contra 57% da cesta no primeiro ano); o mínimo é a metade.
      minimo: 12,
      melhor: "maior",
      descricao: "Parte média da cesta comprada no primeiro ano pelo paciente menos a do apressado, em pontos percentuais: a parcela come a comida.",
    },
    casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda: {
      valor: milesimos((media(normal.paciente.map(comACasa)) - media(normal.apressado.map(comACasa))) / renda),
      // Hoje perto de 0,47; o mínimo é a metade.
      minimo: 0.23,
      melhor: "maior",
      descricao: "Patrimônio mais o valor da casa no mês 24, médio, do paciente menos o do apressado, em fração da renda.",
    },
    casa_paciente_menos_apressado_saude_mes12: {
      valor: centesimos(saude12("paciente") - saude12("apressado")),
      // Hoje perto de 27 pontos (92,5 contra 65,7); o mínimo é a metade.
      minimo: 13,
      melhor: "maior",
      descricao: "Saúde média do paciente menos a do apressado no mês 12, em pontos: a recuperação só devolve o que o mês tirou e a cesta abaixo de 70% tira saúde.",
    },
    casa_paciente_bonus_de_saude_da_casa_24m: {
      valor: centesimos(media(normal.paciente.map(bonusDaCasa))),
      // Hoje perto de 14,5 pontos (antes do núcleo 5, 0,3: a saúde saturava); o mínimo é a metade.
      minimo: 7,
      melhor: "maior",
      descricao: "Bônus de saúde da casa (fogão e mesa) aplicado de fato ao paciente em 24 meses, na média: a casa não é anulada pela saturação.",
    },
    casa_apressado_saude_perdida_pela_cesta_24m: {
      valor: centesimos(media(normal.apressado.map(perdidaPelaCesta))),
      // Hoje perto de 23,5 pontos; o mínimo é a metade.
      minimo: 11,
      melhor: "maior",
      descricao: "Saúde que a cesta abaixo de 70% da referência tira do apressado em 24 meses, na média: a parcela que come a comida pesa na saúde.",
    },
    casa_apressado_saude_mes12: { valor: saude12("apressado"), descricao: "Saúde média do apressado no mês 12 (só acompanhada)." },
    casa_paciente_saude_mes12: { valor: saude12("paciente"), descricao: "Saúde média do paciente no mês 12 (só acompanhada)." },
  };
}

const DIFICULDADES = ["tranquila", "normal", "apertada"];

/**
 * Métricas por dificuldade (núcleo 5): os robôs do mês por 6 meses e os da
 * casa por 24 meses, sem e com o imprevisto do mês 6, em cada dificuldade.
 * Limites na metade do valor de hoje, ou fração e contagem para os
 * invariantes: quem guarda e planeja termina melhor em todas; na apertada, o
 * gastador e o apressado afundam; na tranquila, há folga. A renda vem do
 * balanço (a da dificuldade).
 */
function metricasPorDificuldade(semente) {
  const metricas = {};
  for (const dificuldade of DIFICULDADES) {
    const jogar = (robo, meses, opcoes = {}) =>
      Array.from({ length: SEMENTES }, (_, i) => jogarMeses(robo, { semente: semente + i, meses, dificuldade, ...opcoes }));
    const mes = Object.fromEntries(Object.entries(ROBOS_DO_MES).map(([nome, robo]) => [nome, jogar(robo, MESES)]));
    const imprevisto = { imprevistos: { [MES_DO_IMPREVISTO_DA_CASA]: IMPREVISTO_DOS_ROBOS } };
    const casa = {
      apressado: jogar(ROBOS_DA_CASA.apressado, MESES_DA_CASA),
      paciente: jogar(ROBOS_DA_CASA.paciente, MESES_DA_CASA),
      apressadoComImprevisto: jogar(ROBOS_DA_CASA.apressado, MESES_DA_CASA, imprevisto),
      pacienteComImprevisto: jogar(ROBOS_DA_CASA.paciente, MESES_DA_CASA, imprevisto),
    };
    const renda = mes.gastador[0][0].rendaCentavos;
    const juros = (b) => b.jurosCartaoCentavos + b.jurosParceladoCentavos + b.jurosDaCasaCentavos;
    const usouCartao = (bs) => bs.some((b) => juros(b) + b.foiParaOCartaoCentavos + b.parceladoCentavos + b.parceladoDaCasaCentavos > 0);
    const comACasa = (bs) => bs.at(-1).patrimonioCentavos + bs.at(-1).valorDasMelhoriasCentavos;
    const patrimonio6 = (nome) => media(mes[nome].map((bs) => bs.at(-1).patrimonioCentavos));
    const noMes12 = (lista, campo) => media(lista.map((bs) => bs[11][campo]));
    const parcelado = (bs) => soma(bs.flatMap((b) => b.melhoriasCompradas).filter((c) => c.forma === "parcelado").map((c) => c.precoCentavos));
    const parteDaCesta = (b) => Number(b.resumos.find((r) => r.includes("cesta"))?.match(/(\d+)%/)?.[1] ?? 0);
    const metrica = (nome, campos) => (metricas[`dificuldade_${dificuldade}_${nome}`] = { melhor: campos.maximo === undefined ? "maior" : "menor", ...campos });
    const diferencaComCasa = (a, b) => milesimos((media(casa[a].map(comACasa)) - media(casa[b].map(comACasa))) / renda);
    // Valores de hoje (semente 1) ao lado de cada limite; o limite é a metade.
    const hoje = {
      tranquila: { poupador: 0.715, casa: 0.451, casaImprevisto: 0.451, bemEstar: 20 },
      normal: { poupador: 1.815, casa: 0.466, casaImprevisto: 0.258, bemEstar: 8 },
      apertada: { poupador: 2.473, casa: 0.659, casaImprevisto: 0.437, bemEstar: 6 },
    }[dificuldade];
    metrica("poupador_menos_gastador_patrimonio_sobre_renda", {
      valor: milesimos((patrimonio6("poupador") - patrimonio6("gastador")) / renda),
      minimo: Math.floor((hoje.poupador / 2) * 100) / 100,
      descricao: `Patrimônio médio do poupador menos o do gastador no sexto mês, em fração da renda, na dificuldade ${dificuldade} (hoje perto de ${hoje.poupador}).`,
    });
    metrica("planejadores_meses_negativos", {
      valor: contar([...mes.equilibrado, ...mes.poupador].flat(), (b) => b.saldoFinalCentavos < 0),
      maximo: 0,
      descricao: `Meses em que o equilibrado ou o poupador fecharam no negativo, na dificuldade ${dificuldade}: quem planeja fica no azul.`,
    });
    metrica("casa_paciente_sem_cartao_fracao", {
      valor: fracao([...casa.paciente, ...casa.pacienteComImprevisto], (bs) => !usouCartao(bs)),
      minimo: 1,
      descricao: `Partidas (sem e com o imprevisto do mês 6) em que o paciente nunca usa o cartão em 24 meses, na dificuldade ${dificuldade}.`,
    });
    metrica("casa_patrimonio_com_casa_mes24_paciente_menos_apressado_sobre_renda", {
      valor: diferencaComCasa("paciente", "apressado"),
      minimo: Math.floor((hoje.casa / 2) * 100) / 100,
      descricao: `Patrimônio mais a casa no mês 24, médio, do paciente menos o do apressado, em fração da renda, na dificuldade ${dificuldade} (hoje perto de ${hoje.casa}).`,
    });
    metrica("casa_patrimonio_com_casa_mes24_com_imprevisto_paciente_menos_apressado_sobre_renda", {
      valor: diferencaComCasa("pacienteComImprevisto", "apressadoComImprevisto"),
      minimo: Math.floor((hoje.casaImprevisto / 2) * 100) / 100,
      descricao: `O mesmo, com o imprevisto de R$ 600,00 no mês 6, na dificuldade ${dificuldade} (hoje perto de ${hoje.casaImprevisto}).`,
    });
    metrica("casa_apressado_juros_sobre_preco_minimo", {
      valor: milesimos(Math.min(...casa.apressado.map((bs) => (parcelado(bs) === 0 ? 0 : soma(bs.map(juros)) / parcelado(bs))))),
      minimo: 0.36,
      descricao: `Menor razão, entre as sementes, entre os juros do apressado em 24 meses e o preço que parcelou, na dificuldade ${dificuldade} (hoje perto de 0,72).`,
    });
    metrica("casa_paciente_menos_apressado_bem_estar_mes12", {
      valor: centesimos(noMes12(casa.paciente, "bemEstarFinal") - noMes12(casa.apressado, "bemEstarFinal")),
      minimo: hoje.bemEstar / 2,
      descricao: `Bem-estar médio do paciente menos o do apressado no mês 12, na dificuldade ${dificuldade}: a dívida pesa (hoje perto de ${hoje.bemEstar}).`,
    });
    metricas[`dificuldade_${dificuldade}_casa_paciente_menos_apressado_saude_mes12`] = {
      valor: centesimos(noMes12(casa.paciente, "saudeFinal") - noMes12(casa.apressado, "saudeFinal")),
      descricao: `Saúde média do paciente menos a do apressado no mês 12, na dificuldade ${dificuldade} (só acompanhada).`,
    };
    if (dificuldade === "apertada") {
      metrica("gastador_negativo_fracao", {
        valor: fracao(mes.gastador, (bs) => bs.at(-1).saldoFinalCentavos < 0),
        minimo: 1,
        descricao: "Partidas em que o gastador fecha o sexto mês no negativo, na apertada.",
      });
      metrica("casa_apressado_deve_mais_que_tem_mes12_fracao", {
        valor: fracao(casa.apressado, (bs) => bs[11].patrimonioCentavos < 0),
        minimo: 1,
        descricao: "Partidas em que o apressado deve mais do que tem no mês 12, na apertada: quem parcela tudo afunda.",
      });
      metrica("casa_apressado_cesta_primeiro_ano", {
        valor: centesimos(media(casa.apressado.flatMap((bs) => bs.slice(0, 12)).map(parteDaCesta))),
        maximo: 70,
        descricao: "Parte média da cesta que o apressado compra no primeiro ano, na apertada: abaixo de 70% a saúde cai (hoje perto de 64).",
      });
    }
    if (dificuldade === "tranquila") {
      metrica("gastador_meses_negativos", {
        valor: contar(mes.gastador.flat(), (b) => b.saldoFinalCentavos < 0),
        maximo: 0,
        descricao: "Meses em que o gastador fecha no negativo, na tranquila: há folga.",
      });
      metrica("equilibrado_cesta_completa_fracao", {
        valor: fracao(mes.equilibrado.flat(), (b) => parteDaCesta(b) === 100),
        minimo: 1,
        descricao: "Meses em que o equilibrado compra a cesta inteira, na tranquila: há folga.",
      });
    }
  }
  return metricas;
}

// Leituras do balanço de um mês.
const gasto = (b) => -b.gastosCentavos;
const disponivel = (b) => b.saldoInicialCentavos + b.rendaCentavos - b.contasCentavos - b.pagoAoCartaoCentavos;
const sorteio = (b) => sortearMes(sementeDoMes(b.semente, b.mes));

export function avaliar({ semente }) {
  const normal = jogarTodos(semente, {});
  const comDivida = jogarTodos(semente, { dividaInicialCentavos: DIVIDA_CENTAVOS });
  const meses = (nome) => [...normal[nome], ...comDivida[nome]].flat();
  const finais = (nome) => [...normal[nome], ...comDivida[nome]].map((balancos) => balancos.at(-1));
  const finaisNormais = (nome) => normal[nome].map((balancos) => balancos.at(-1));
  const renda = normal.gastador[0][0].rendaCentavos;
  const patrimonioMedio = (nome) => Math.round(media(finaisNormais(nome).map((b) => b.patrimonioCentavos)));
  const saudeMedia = (nome) => centesimos(media(finaisNormais(nome).map((b) => b.saudeFinal)));
  const patrimonio = { gastador: patrimonioMedio("gastador"), equilibrado: patrimonioMedio("equilibrado"), poupador: patrimonioMedio("poupador") };
  const saude = { gastador: saudeMedia("gastador"), equilibrado: saudeMedia("equilibrado"), poupador: saudeMedia("poupador") };

  // Comportamento de cada robô, mês a mês, contra os sorteios do mês.
  const tudoDoGastador = (b) => {
    const s = sorteio(b);
    return s.precoCestaCentavos + soma(s.tentacoesCentavos) + s.passeioCentavos;
  };
  const cestaQueCabe = (b, guardado) => Math.min(sorteio(b).precoCestaCentavos, Math.max(0, disponivel(b) - guardado));
  const deficitDoGastador = media(normal.gastador.flat().map((b) => gasto(b) - (b.rendaCentavos - b.contasCentavos)));

  return {
    metricas: {
      gastador_negativo_fracao: {
        valor: fracao(finais("gastador"), (b) => b.saldoFinalCentavos < 0),
        minimo: 1,
        melhor: "maior",
        descricao: "Partidas (com e sem dívida) em que o gastador termina o sexto mês com saldo negativo.",
      },
      equilibrado_nao_negativo_fracao: {
        valor: fracao(finais("equilibrado"), (b) => b.saldoFinalCentavos >= 0),
        minimo: 1,
        melhor: "maior",
        descricao: "Partidas (com e sem dívida) em que o equilibrado termina o sexto mês sem saldo negativo.",
      },
      poupador_patrimonio_positivo_fracao: {
        valor: fracao(finais("poupador"), (b) => b.patrimonioCentavos > 0),
        minimo: 1,
        melhor: "maior",
        descricao: "Partidas (com e sem dívida) em que o poupador termina o sexto mês com patrimônio (saldo mais reserva menos cartão) positivo.",
      },
      gastador_meses_sem_comprar_tudo: {
        valor: contar(meses("gastador"), (b) => gasto(b) !== tudoDoGastador(b)),
        maximo: 0,
        melhor: "menor",
        descricao: "Meses em que o gastador não comprou a cesta inteira, todos os lanches e o passeio sorteados.",
      },
      equilibrado_meses_acima_da_sobra: {
        valor: contar(meses("equilibrado"), (b) => gasto(b) > Math.max(0, disponivel(b))),
        maximo: 0,
        melhor: "menor",
        descricao: "Meses em que o equilibrado gastou mais do que a sobra do mês.",
      },
      equilibrado_meses_sem_a_cesta_que_cabia: {
        valor: contar(meses("equilibrado"), (b) => gasto(b) < cestaQueCabe(b, 0)),
        maximo: 0,
        melhor: "menor",
        descricao: "Meses em que o equilibrado comprou menos da cesta do que a sobra cobria.",
      },
      poupador_meses_acima_do_que_sobra_da_reserva: {
        valor: contar(meses("poupador"), (b) => gasto(b) > Math.max(0, disponivel(b) - RESERVA_DO_POUPADOR_CENTAVOS)),
        maximo: 0,
        melhor: "menor",
        descricao: "Meses em que o poupador gastou mais do que a sobra menos a reserva.",
      },
      poupador_meses_sem_a_cesta_que_cabia: {
        valor: contar(meses("poupador"), (b) => gasto(b) < cestaQueCabe(b, b.guardadoNaReservaCentavos)),
        maximo: 0,
        melhor: "menor",
        descricao: "Meses em que o poupador comprou menos da cesta do que cabia depois de guardar a reserva.",
      },
      poupador_reserva_final_media_sobre_renda: {
        valor: milesimos(media(finaisNormais("poupador").map((b) => b.reservaFinalCentavos)) / renda),
        // Seis meses guardando 10% da renda dão 0,6; o mínimo é a metade disso.
        minimo: 0.3,
        melhor: "maior",
        descricao: "Reserva média do poupador no fim do sexto mês (sem dívida), em fração da renda.",
      },
      gastador_deficit_medio_sobre_renda: {
        valor: milesimos(deficitDoGastador / renda),
        // A margem do núcleo 2: mesmo com R$ 300,00 (10% da renda) a mais, o gastador fecha negativo.
        minimo: 0.1,
        melhor: "maior",
        descricao: "Quanto o gastador gasta por mês além da sobra (renda menos contas), na média, em fração da renda.",
      },
      poupador_menos_equilibrado_patrimonio_medio_sobre_renda: {
        valor: milesimos((patrimonio.poupador - patrimonio.equilibrado) / renda),
        // Hoje perto de 0,6 (a reserva guardada e o rendimento); o mínimo é a metade.
        minimo: 0.3,
        melhor: "maior",
        descricao: "Patrimônio médio do poupador menos o do equilibrado no fim do sexto mês (sem dívida), em fração da renda.",
      },
      equilibrado_menos_gastador_patrimonio_medio_sobre_renda: {
        valor: milesimos((patrimonio.equilibrado - patrimonio.gastador) / renda),
        // Seis meses com o déficit mínimo de 10% da renda já dão 0,6 (hoje perto de 1,2).
        minimo: 0.6,
        melhor: "maior",
        descricao: "Patrimônio médio do equilibrado menos o do gastador no fim do sexto mês (sem dívida), em fração da renda.",
      },
      poupador_menos_gastador_saude_media: {
        valor: centesimos(saude.poupador - saude.gastador),
        // Até o núcleo 4, perto de 50 com a saturação em 100; com o equilíbrio
        // da saúde (núcleo 5), perto de 23,7. O mínimo é a metade de hoje.
        minimo: 12,
        melhor: "maior",
        descricao: "Saúde final média do poupador menos a do gastador (sem dívida), em pontos (hoje perto de 23,7; o mínimo é a metade).",
      },
      equilibrado_menos_gastador_saude_media: {
        valor: centesimos(saude.equilibrado - saude.gastador),
        minimo: 25,
        melhor: "maior",
        descricao: "Saúde final média do equilibrado menos a do gastador (sem dívida), em pontos (hoje perto de 30; até o núcleo 4, perto de 50).",
      },
      sementes_com_resultado_distinto_fracao: {
        valor: new Set(finaisNormais("gastador").map((b) => b.patrimonioCentavos)).size / SEMENTES,
        minimo: 0.8,
        melhor: "maior",
        descricao: "Fração de sementes com patrimônio final do gastador diferente: o sorteio varia de verdade.",
      },
      gastador_patrimonio_medio_centavos: { valor: patrimonio.gastador, descricao: "Patrimônio final médio do gastador (sem dívida), em centavos." },
      equilibrado_patrimonio_medio_centavos: { valor: patrimonio.equilibrado, descricao: "Patrimônio final médio do equilibrado (sem dívida), em centavos." },
      poupador_patrimonio_medio_centavos: { valor: patrimonio.poupador, descricao: "Patrimônio final médio do poupador (sem dívida), em centavos." },
      gastador_saude_media: { valor: saude.gastador, descricao: "Saúde final média do gastador (sem dívida)." },
      equilibrado_saude_media: { valor: saude.equilibrado, descricao: "Saúde final média do equilibrado (sem dívida)." },
      poupador_saude_media: { valor: saude.poupador, descricao: "Saúde final média do poupador (sem dívida)." },
      ...metricasDaCasa(semente, renda),
      ...metricasPorDificuldade(semente),
    },
  };
}
