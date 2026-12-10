// Eval da compra em cartões para o executor dos evals (convenção da frente de
// Evals: `avaliar({ semente })` devolve `{ metricas }`, cada métrica com `valor`,
// `minimo`/`maximo` opcionais, `melhor` opcional e `descricao`). Adaptador fino
// sobre os robôs: joga os quatro em 200 sementes a partir da semente da rodada.
// O orçamento não sai da lista de nenhum robô (é a média dos cartões menos
// processados a preço cheio, mais a folga), então os limites podem falhar se o
// catálogo, os preços ou as promoções mudarem. Os limites são frações e ordens,
// não preços. Médias entram sem limite, só para acompanhar.
import { VERSAO_CONTRATO } from "../../../nucleo/contrato/index.js";
import { ROBOS, jogarComRobo } from "./robos_compras.js";

export const SEMENTES_DO_EVAL = 200;

const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;
const fracao = (lista, condicao) => lista.filter(condicao).length / lista.length;
const centesimos = (valor) => Math.round(valor * 100) / 100;

/** Estado do mês das partidas do eval: só a semente muda. */
export const estadoDoEval = (semente) => ({ versaoContrato: VERSAO_CONTRATO, mes: 1, semente, saldoCentavos: 140500, saude: 60, energia: 100 });

/** Pegou ao menos um cartão com promoção na partida. */
export const pegouPromocao = ({ partida }) => partida.escolhas.some((e, i) => e !== null && partida.lista.itens[i].cartoes[e].promocao !== null);

/** Joga cada robô nas sementes: { nome: [{ partida, avaliacao, resultado }] }. */
export function jogarSementes(semente, quantas = SEMENTES_DO_EVAL) {
  return Object.fromEntries(
    Object.keys(ROBOS).map((nome) => [nome, Array.from({ length: quantas }, (_, i) => jogarComRobo(nome, estadoDoEval(semente + i)))]),
  );
}

/** Métricas a partir das partidas de cada robô (separado de `avaliar` para o teste ver cada limite falhar). */
export function metricasDosJogos(jogos) {
  const avaliacoes = (nome) => jogos[nome].map((j) => j.avaliacao);
  const estrelas = (nome) => centesimos(media(avaliacoes(nome).map((a) => a.estrelas)));
  const saude = (nome) => centesimos(media(avaliacoes(nome).map((a) => a.variacaoSaude)));
  const noMeio = (f) => (f("promocao") < f("aleatorio") && f("aleatorio") < f("comparador") ? 1 : 0);
  const evitaNuncaAcima = jogos.evitaPromocao.every((j, i) => j.avaliacao.estrelas <= jogos.comparador[i].avaliacao.estrelas);

  const metricas = {
    promocao_ate_1_estrela_fracao: {
      valor: fracao(avaliacoes("promocao"), (a) => a.estrelas <= 1),
      minimo: 1,
      melhor: "maior",
      descricao: "Sementes em que o robô que pega toda promoção fica com no máximo uma estrela.",
    },
    comparador_3_estrelas_fracao: {
      valor: fracao(avaliacoes("comparador"), (a) => a.estrelas === 3),
      minimo: 1,
      melhor: "maior",
      descricao: "Sementes em que o robô que compara preço e escolhe o menos processado fica com três estrelas.",
    },
    comparador_pega_promocao_fracao: {
      valor: fracao(jogos.comparador, pegouPromocao),
      minimo: 0.9,
      melhor: "maior",
      descricao: "Sementes em que o comparador aproveita ao menos uma promoção boa (ela vence na conta pela quantidade da lista).",
    },
    evita_promocao_abaixo_do_comparador: {
      valor: evitaNuncaAcima && estrelas("evitaPromocao") < estrelas("comparador") ? 1 : 0,
      minimo: 1,
      melhor: "maior",
      descricao: "1 quando o robô que evita toda promoção nunca passa o comparador em estrelas e fica abaixo dele na média.",
    },
    aleatorio_no_meio: {
      valor: noMeio(estrelas) * noMeio(saude),
      minimo: 1,
      melhor: "maior",
      descricao: "1 quando o robô aleatório fica entre o da promoção e o comparador na média de estrelas e de saúde.",
    },
    promocao_acima_do_orcamento_fracao: {
      valor: fracao(avaliacoes("promocao"), (a) => a.estouroCentavos > 0),
      descricao: "Sementes em que o robô da promoção passa do orçamento.",
    },
  };
  for (const nome of Object.keys(ROBOS)) {
    const chave = nome.replace(/[A-Z]/g, (letra) => `_${letra.toLowerCase()}`);
    metricas[`${chave}_estrelas_media`] = { valor: estrelas(nome), descricao: `Média de estrelas do robô ${nome}.` };
    metricas[`${chave}_saude_media`] = { valor: saude(nome), descricao: `Média da variação de saúde do robô ${nome}.` };
  }
  return metricas;
}

export function avaliar({ semente }) {
  return { metricas: metricasDosJogos(jogarSementes(semente)) };
}
