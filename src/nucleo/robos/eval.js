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
import { ROBOS_DO_MES, jogarMeses, sortearMes, RESERVA_DO_POUPADOR_CENTAVOS } from "./robos_do_mes.js";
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
        minimo: 25,
        melhor: "maior",
        descricao: "Saúde final média do poupador menos a do gastador (sem dívida), em pontos (hoje perto de 50; o mínimo é a metade).",
      },
      equilibrado_menos_gastador_saude_media: {
        valor: centesimos(saude.equilibrado - saude.gastador),
        minimo: 25,
        melhor: "maior",
        descricao: "Saúde final média do equilibrado menos a do gastador (sem dívida), em pontos (hoje perto de 50; o mínimo é a metade).",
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
    },
  };
}
