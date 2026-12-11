// Eval do conteúdo para o executor dos evals (tools/evals.mjs): adaptador fino
// sobre o robô dos eventos. Joga cada opção do catálogo de eventos (com a de
// ignorar nos leves) por 6 meses com as regras do núcleo, em cada dificuldade
// com a intensidade dela e a família que reage (corta o que não é essencial e
// usa a reserva antes do cartão), e conta as opções dominantes, que precisam
// ser zero nas três (docs/JOGO.md: "Nenhuma opção é dominante"). Os pares
// marcados como lição do evento saem da contagem e são só acompanhados.
// Plano da etapa 4 do conteúdo.
import { CATALOGO_DE_EVENTOS } from "../regras/catalogo.js";
import { DIFICULDADES_DO_ROBO, SEMENTES_COM_RISCO, avaliarCatalogo } from "./robo_dos_eventos.js";

/** Mínimo de eventos do catálogo (plano da etapa 4, critério 5). */
const MINIMO_DE_EVENTOS = 24;

export function avaliar({ semente }) {
  const { eventos } = CATALOGO_DE_EVENTOS;
  const resultados = Object.fromEntries(DIFICULDADES_DO_ROBO.map((d) => [d, avaliarCatalogo(eventos, { semente, sementesComRisco: SEMENTES_COM_RISCO, dificuldade: d })]));
  const metricas = {};
  for (const [dificuldade, resultado] of Object.entries(resultados)) {
    metricas[`eventos_opcoes_dominantes_${dificuldade}`] = {
      valor: resultado.dominancias.length,
      maximo: 0,
      melhor: "menor",
      descricao: `Pares de opções do mesmo evento (com a de ignorar nos leves) em que uma vence a outra em tudo (dinheiro na semana, patrimônio no mês 6, saúde, energia, bem-estar e cada necessidade), jogando 6 meses com as regras do núcleo na dificuldade ${dificuldade}, com a intensidade dela e a família que reage; os pares que são a lição do evento não contam.`,
    };
  }
  const normal = resultados.normal;
  metricas.eventos_pares_da_licao = {
    valor: DIFICULDADES_DO_ROBO.reduce((soma, d) => soma + resultados[d].licoes.length, 0),
    descricao: "Pares dominantes marcados como a lição do evento (a falta de reserva), somados nas três dificuldades (só acompanhada).",
  };
  metricas.eventos_jogados = { valor: normal.eventos, minimo: MINIMO_DE_EVENTOS, melhor: "maior", descricao: "Eventos do catálogo jogados pelo robô dos eventos." };
  metricas.eventos_opcoes_jogadas = { valor: normal.opcoes, descricao: "Opções dos eventos jogadas pelo robô, com a de ignorar nos leves (só acompanhada)." };
  return { metricas };
}
