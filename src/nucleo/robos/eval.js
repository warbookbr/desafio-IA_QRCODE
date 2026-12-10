// Eval do núcleo para o executor dos evals (tools/evals.mjs): adaptador fino
// sobre os robôs do mês, sem regra nem robô novo. Joga os três robôs por seis
// meses em 50 sementes (a partir da semente da rodada), partindo de saldo zero e
// de uma dívida, como o teste testes/robos_do_mes.test.js, e mede os mesmos
// invariantes do equilíbrio do mês.
//
// Os limites são proporções e diferenças, não valores do mês: eles continuam
// valendo se a renda ou as contas mudarem. Saldos e saúde médios entram sem
// limite, só para acompanhar a evolução no histórico.
import { ROBOS_DO_MES, jogarMeses } from "./robos_do_mes.js";

const SEMENTES = 50;
const MESES = 6;
const DIVIDA_CENTAVOS = 100000; // R$ 1.000,00 de dívida do cartão antes da primeira renda, como no teste dos robôs

const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;
const fracao = (lista, condicao) => lista.filter(condicao).length / lista.length;
const centesimos = (valor) => Math.round(valor * 100) / 100;

/** Joga cada robô em todas as sementes: { nome: [balanços de cada partida] }. */
function jogarTodos(semente, opcoes) {
  return Object.fromEntries(
    Object.entries(ROBOS_DO_MES).map(([nome, robo]) => [
      nome,
      Array.from({ length: SEMENTES }, (_, i) => jogarMeses(robo, { semente: semente + i, meses: MESES, ...opcoes })),
    ]),
  );
}

export function avaliar({ semente }) {
  const normal = jogarTodos(semente, {});
  const comDivida = jogarTodos(semente, { dividaInicialCentavos: DIVIDA_CENTAVOS });
  const finais = (nome) => [...normal[nome], ...comDivida[nome]].map((balancos) => balancos.at(-1));
  const finaisNormais = (nome) => normal[nome].map((balancos) => balancos.at(-1));
  const saldoMedio = (nome) => Math.round(media(finaisNormais(nome).map((b) => b.patrimonioCentavos)));
  const saudeMedia = (nome) => centesimos(media(finaisNormais(nome).map((b) => b.saudeFinal)));
  const disponivel = (b) => b.saldoInicialCentavos + b.rendaCentavos - b.contasCentavos - b.pagoAoCartaoCentavos;
  const mesesAcimaDaSobra = [...normal.equilibrado, ...comDivida.equilibrado].flat().filter((b) => -b.gastosCentavos > Math.max(0, disponivel(b))).length;

  const saldo = { gastador: saldoMedio("gastador"), equilibrado: saldoMedio("equilibrado"), poupador: saldoMedio("poupador") };
  const saude = { gastador: saudeMedia("gastador"), equilibrado: saudeMedia("equilibrado"), poupador: saudeMedia("poupador") };

  return {
    metricas: {
      gastador_negativo_fracao: {
        valor: fracao(finais("gastador"), (b) => b.saldoFinalCentavos < 0),
        minimo: 1,
        melhor: "maior",
        descricao: "Partidas (com e sem dívida) em que o gastador termina o sexto mês negativo.",
      },
      equilibrado_nao_negativo_fracao: {
        valor: fracao(finais("equilibrado"), (b) => b.saldoFinalCentavos >= 0),
        minimo: 1,
        melhor: "maior",
        descricao: "Partidas (com e sem dívida) em que o equilibrado termina o sexto mês sem saldo negativo.",
      },
      poupador_positivo_fracao: {
        valor: fracao(finais("poupador"), (b) => b.patrimonioCentavos > 0),
        minimo: 1,
        melhor: "maior",
        descricao: "Partidas (com e sem dívida) em que o poupador termina o sexto mês positivo.",
      },
      equilibrado_meses_acima_da_sobra: {
        valor: mesesAcimaDaSobra,
        maximo: 0,
        melhor: "menor",
        descricao: "Meses em que o equilibrado gastou mais do que a sobra do mês.",
      },
      poupador_menos_equilibrado_saldo_medio_centavos: {
        valor: saldo.poupador - saldo.equilibrado,
        minimo: 1,
        melhor: "maior",
        descricao: "Saldo final médio do poupador menos o do equilibrado (sem dívida), em centavos.",
      },
      equilibrado_menos_gastador_saldo_medio_centavos: {
        valor: saldo.equilibrado - saldo.gastador,
        minimo: 1,
        melhor: "maior",
        descricao: "Saldo final médio do equilibrado menos o do gastador (sem dívida), em centavos.",
      },
      poupador_menos_gastador_saude_media: {
        valor: centesimos(saude.poupador - saude.gastador),
        minimo: 0.01,
        melhor: "maior",
        descricao: "Saúde final média do poupador menos a do gastador (sem dívida).",
      },
      equilibrado_menos_gastador_saude_media: {
        valor: centesimos(saude.equilibrado - saude.gastador),
        minimo: 0.01,
        melhor: "maior",
        descricao: "Saúde final média do equilibrado menos a do gastador (sem dívida).",
      },
      gastador_saldo_medio_centavos: { valor: saldo.gastador, descricao: "Saldo final médio do gastador (sem dívida), em centavos." },
      equilibrado_saldo_medio_centavos: { valor: saldo.equilibrado, descricao: "Saldo final médio do equilibrado (sem dívida), em centavos." },
      poupador_saldo_medio_centavos: { valor: saldo.poupador, descricao: "Saldo final médio do poupador (sem dívida), em centavos." },
      gastador_saude_media: { valor: saude.gastador, descricao: "Saúde final média do gastador (sem dívida)." },
      equilibrado_saude_media: { valor: saude.equilibrado, descricao: "Saúde final média do equilibrado (sem dívida)." },
      poupador_saude_media: { valor: saude.poupador, descricao: "Saúde final média do poupador (sem dívida)." },
    },
  };
}
