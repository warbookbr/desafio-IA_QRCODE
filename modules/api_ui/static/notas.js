// Histórico de notas (área Notas): cada nota é uma linha; o texto dela só abre ao clicar.
import { dataCurta, el, mostrar, porId, reais } from "./util.js";

function linhaDaNota(nota) {
  const resumo = nota.diagnostico_ia || "Esta nota não tem resumo.";
  return el("details", {}, [
    el("summary", {}, [
      el("span", { classe: "data", texto: dataCurta(nota.data_emissao) }),
      el("span", { classe: "local" }, [el("span", { classe: "nome-local", texto: nota.estabelecimento })]),
      el("span", { classe: "valor", texto: reais(nota.valor_total) }),
    ]),
    el("p", { classe: "caixa-texto", texto: resumo }),
  ]);
}

// Recebe a resposta de /api/analytics. O total de todas as notas aparece só aqui,
// nunca no Resumo, que mostra o mês.
export function renderizarNotas(dados) {
  const total = dados.total_notas || 0;
  porId("notas-subtitulo").textContent = total === 0
    ? "Nenhuma nota lida ainda."
    : `${total} ${total === 1 ? "nota lida" : "notas lidas"} · ${reais(dados.gasto_total)} no total`;

  const recentes = dados.notas_recentes || [];
  mostrar(porId("historico-card"), recentes.length > 0);
  porId("historico-titulo").textContent = recentes.length < total
    ? `Histórico (as ${recentes.length} mais recentes)`
    : "Histórico";
  porId("historico-lista").replaceChildren(...recentes.map(linhaDaNota));

  const descontos = porId("descontos");
  const diferenca = dados.descontos_acrescimos || 0;
  mostrar(descontos, Math.abs(diferenca) >= 0.01);
  descontos.textContent =
    `Descontos e acréscimos: ${reais(diferenca)} ` +
    `(total pago ${reais(dados.gasto_total)} = itens ${reais(dados.soma_itens)} ` +
    `${diferenca < 0 ? "menos descontos" : "mais acréscimos"}).`;
}
