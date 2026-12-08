// Histórico de notas (área Notas): cada nota é uma linha; ao abrir, o detalhe da nota
// (o mesmo da nota lida) é buscado na API uma vez.
import { montarNotaLida } from "./nota_lida.js";
import { api, dataCurta, el, mensagemDeErro, mostrar, porId, reais } from "./util.js";

async function abrirDetalhe(detalhe, chave) {
  if (detalhe.dataset.carregado) return;
  detalhe.dataset.carregado = "1";
  detalhe.replaceChildren(el("p", { classe: "texto-apoio", texto: "Carregando a nota..." }));
  const resposta = await api(`/api/receipts/${encodeURIComponent(chave)}`);
  if (!resposta.ok) {
    delete detalhe.dataset.carregado;
    const erro = mensagemDeErro(resposta.dados, "Não foi possível abrir a nota.");
    detalhe.replaceChildren(el("p", { classe: "texto-apoio", texto: erro }));
    return;
  }
  detalhe.replaceChildren(...montarNotaLida(resposta.dados));
}

function linhaDaNota(nota) {
  const detalhe = el("div", { classe: "nota-detalhe" });
  const linha = el("details", {}, [
    el("summary", {}, [
      el("span", { classe: "data", texto: dataCurta(nota.data_emissao) }),
      el("span", { classe: "local" }, [el("span", { classe: "nome-local", texto: nota.estabelecimento })]),
      el("span", { classe: "valor", texto: reais(nota.valor_total) }),
    ]),
    detalhe,
  ]);
  linha.addEventListener("toggle", () => {
    if (linha.open) abrirDetalhe(detalhe, nota.chave_acesso);
  });
  return linha;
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
  descontos.textContent = `${diferenca < 0 ? "Descontos" : "Acréscimos"}: ${reais(Math.abs(diferenca))}`;
}
