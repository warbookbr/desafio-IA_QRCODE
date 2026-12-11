// Eval do conteúdo para o executor dos evals (tools/evals.mjs): adaptador fino
// sobre o robô dos eventos. Joga cada opção do catálogo de eventos por 6 meses
// com as regras do núcleo (várias sementes, a partir da semente da rodada, nos
// eventos com risco) e conta as opções dominantes na família com reserva, que
// precisam ser zero (docs/JOGO.md: "Nenhuma opção é dominante"). Na normal e na
// apertada, sem reserva, a contagem só é acompanhada: lá todo custo vira dívida
// e o peso da dívida no bem-estar decide (dado para a etapa 6 do núcleo).
// Plano da etapa 4 do conteúdo.
import { CATALOGO_DE_EVENTOS } from "../regras/catalogo.js";
import { DIFICULDADE_DO_ROBO, SEMENTES_COM_RISCO, avaliarCatalogo } from "./robo_dos_eventos.js";

/** Mínimo de eventos do catálogo (plano da etapa 4, critério 5). */
const MINIMO_DE_EVENTOS = 24;

export function avaliar({ semente }) {
  const jogar = (dificuldade) => avaliarCatalogo(CATALOGO_DE_EVENTOS.eventos, { semente, sementesComRisco: SEMENTES_COM_RISCO, dificuldade });
  const resultado = jogar(DIFICULDADE_DO_ROBO);
  const semReserva = (dificuldade) => ({
    valor: jogar(dificuldade).dominancias.length,
    descricao: `Pares de opções dominantes na dificuldade ${dificuldade}, sem reserva, em que todo custo vira dívida no cartão (só acompanhada, para a etapa 6 do núcleo).`,
  });
  return {
    metricas: {
      eventos_opcoes_dominantes: {
        valor: resultado.dominancias.length,
        maximo: 0,
        melhor: "menor",
        descricao: "Pares de opções do mesmo evento em que uma vence a outra em tudo (dinheiro na semana, patrimônio no mês 6, saúde, energia, bem-estar e necessidades), jogando 6 meses com as regras do núcleo na família com reserva (tranquila).",
      },
      eventos_jogados: {
        valor: resultado.eventos,
        minimo: MINIMO_DE_EVENTOS,
        melhor: "maior",
        descricao: "Eventos do catálogo jogados pelo robô dos eventos.",
      },
      eventos_opcoes_dominantes_normal: semReserva("normal"),
      eventos_opcoes_dominantes_apertada: semReserva("apertada"),
      eventos_opcoes_jogadas: {
        valor: resultado.opcoes,
        descricao: "Opções dos eventos jogadas pelo robô (só acompanhada).",
      },
    },
  };
}
