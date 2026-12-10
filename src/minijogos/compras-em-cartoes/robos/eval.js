// Eval da compra em cartões para o executor dos evals (convenção da frente de
// Evals: `avaliar({ semente })` devolve `{ metricas }`). Adaptador fino sobre os
// robôs: joga os três em 200 sementes a partir da semente da rodada e mede os
// invariantes do minijogo. Os limites são frações e ordens, não valores de
// preço: continuam valendo se o conteúdo mudar. Médias entram sem limite, só
// para acompanhar.
import { VERSAO_CONTRATO } from "../../../nucleo/contrato/index.js";
import { ROBOS, jogarComRobo } from "./robos_compras.js";

const SEMENTES = 200;

const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;
const fracao = (lista, condicao) => lista.filter(condicao).length / lista.length;
const centesimos = (valor) => Math.round(valor * 100) / 100;

const estado = (semente) => ({ versaoContrato: VERSAO_CONTRATO, mes: 1, semente, saldoCentavos: 140500, saude: 60, energia: 100 });

export function avaliar({ semente }) {
  const partidas = Object.fromEntries(
    Object.keys(ROBOS).map((nome) => [nome, Array.from({ length: SEMENTES }, (_, i) => jogarComRobo(nome, estado(semente + i)).avaliacao)]),
  );
  const estrelas = (nome) => centesimos(media(partidas[nome].map((a) => a.estrelas)));
  const saude = (nome) => centesimos(media(partidas[nome].map((a) => a.variacaoSaude)));
  const noMeio = (f) => (f("promocao") < f("aleatorio") && f("aleatorio") < f("comparador") ? 1 : 0);

  const metricas = {
    promocao_ate_1_estrela_fracao: {
      valor: fracao(partidas.promocao, (a) => a.estrelas <= 1),
      minimo: 1,
      melhor: "maior",
      descricao: "Sementes em que o robô que pega toda promoção fica com no máximo uma estrela.",
    },
    comparador_3_estrelas_fracao: {
      valor: fracao(partidas.comparador, (a) => a.estrelas === 3),
      minimo: 1,
      melhor: "maior",
      descricao: "Sementes em que o robô que compara preço e escolhe o menos processado fica com três estrelas.",
    },
    aleatorio_no_meio: {
      valor: noMeio(estrelas) * noMeio(saude),
      minimo: 1,
      melhor: "maior",
      descricao: "1 quando o robô aleatório fica entre o da promoção e o comparador na média de estrelas e de saúde.",
    },
    promocao_acima_do_orcamento_fracao: {
      valor: fracao(partidas.promocao, (a) => a.estouroCentavos > 0),
      descricao: "Sementes em que o robô da promoção passa do orçamento.",
    },
  };
  for (const nome of Object.keys(ROBOS)) {
    metricas[`${nome}_estrelas_media`] = { valor: estrelas(nome), descricao: `Média de estrelas do robô ${nome}.` };
    metricas[`${nome}_saude_media`] = { valor: saude(nome), descricao: `Média da variação de saúde do robô ${nome}.` };
  }
  return { metricas };
}
