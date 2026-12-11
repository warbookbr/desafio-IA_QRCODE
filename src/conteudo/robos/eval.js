// Eval do conteúdo para o executor dos evals (tools/evals.mjs): adaptador fino
// sobre o robô dos eventos. Joga cada opção do catálogo de eventos (com a de
// ignorar nos leves) por 6 meses com as regras do núcleo, em cada dificuldade
// com a intensidade dela, em todos os contextos do robô (o evento em cada
// semana do mês 1 e do mês 3, antes e depois das compras, com a família que
// corta a cesta e com a que não corta), e conta as opções dominantes: a
// métrica de cada dificuldade é o pior contexto, e precisa ser zero nas três
// (docs/JOGO.md: "Nenhuma opção é dominante"). Os pares marcados como lição do
// evento, na dificuldade e na família, saem da contagem e são só acompanhados.
// Plano da etapa 4 do conteúdo.
import { CATALOGO_DE_EVENTOS } from "../regras/catalogo.js";
import { CONTEXTOS_DO_ROBO, DIFICULDADES_DO_ROBO, SEMENTES_COM_RISCO, avaliarEmTodosOsContextos } from "./robo_dos_eventos.js";

/** Mínimo de eventos do catálogo (plano da etapa 4, critério 5). */
const MINIMO_DE_EVENTOS = 24;

export function avaliar({ semente }) {
  const { eventos } = CATALOGO_DE_EVENTOS;
  const resultados = Object.fromEntries(DIFICULDADES_DO_ROBO.map((d) => [d, avaliarEmTodosOsContextos(eventos, { semente, sementesComRisco: SEMENTES_COM_RISCO, dificuldade: d })]));
  const metricas = {};
  for (const [dificuldade, resultado] of Object.entries(resultados)) {
    metricas[`eventos_opcoes_dominantes_${dificuldade}`] = {
      valor: resultado.maximo,
      maximo: 0,
      melhor: "menor",
      descricao: `Pares de opções do mesmo evento (com a de ignorar nos leves) em que uma vence a outra em tudo (dinheiro na semana, patrimônio no fim com e sem o piso da cesta, saúde, energia, bem-estar e meta aberta), jogando 6 meses com as regras do núcleo na dificuldade ${dificuldade}, com a intensidade dela; o maior número entre os ${CONTEXTOS_DO_ROBO.length} contextos (semanas 1 a 4 dos meses 1 e 3, as duas famílias); os pares que são a lição do evento ali não contam.`,
    };
  }
  const paresDaLicao = new Set(DIFICULDADES_DO_ROBO.flatMap((d) => resultados[d].licoes.map((p) => `${d}|${p.evento}|${p.dominante}|${p.dominada}|${p.contexto.familia}`)));
  metricas.eventos_pares_da_licao = {
    valor: paresDaLicao.size,
    descricao: "Pares dominantes marcados como a lição do evento, distintos por dificuldade e família, somados nas três dificuldades (só acompanhada).",
  };
  const [primeiro] = resultados.normal.porContexto;
  metricas.eventos_jogados = { valor: primeiro.eventos, minimo: MINIMO_DE_EVENTOS, melhor: "maior", descricao: "Eventos do catálogo jogados pelo robô dos eventos." };
  metricas.eventos_opcoes_jogadas = { valor: primeiro.opcoes, descricao: "Opções dos eventos jogadas pelo robô em cada contexto, com a de ignorar nos leves (só acompanhada)." };
  return { metricas };
}
