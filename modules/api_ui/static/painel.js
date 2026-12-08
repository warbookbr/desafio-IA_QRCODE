// Painel do período: resumo do mês, seletor de mês, números do perfil e histórico de notas.
import { renderizarDetalhes, renderizarTendencia } from "./painel_detalhes.js";
import {
  api, el, estado, linhaDeTexto, mostrar, nomeMes, numero, pct, porId, reais,
} from "./util.js";

function renderizarAnalytics(dados) {
  porId("kpi-total").textContent = reais(dados.gasto_total);
  porId("kpi-notas").textContent = String(dados.total_notas || 0);

  const descontos = porId("descontos");
  const diferenca = dados.descontos_acrescimos || 0;
  mostrar(descontos, Math.abs(diferenca) >= 0.01);
  descontos.textContent =
    `Descontos e acréscimos: ${reais(diferenca)} ` +
    `(total pago ${reais(dados.gasto_total)} = itens ${reais(dados.soma_itens)} ` +
    `${diferenca < 0 ? "menos descontos" : "mais acréscimos"}).`;

  const tbody = porId("historico-tbody");
  tbody.replaceChildren();
  for (const nota of dados.notas_recentes || []) {
    tbody.appendChild(linhaDeTexto([
      (nota.data_emissao || "").slice(0, 10),
      nota.estabelecimento,
      reais(nota.valor_total),
      nota.diagnostico_ia || "",
    ]));
  }
}

function renderizarSeletor(indicadores) {
  const seletor = porId("seletor-mes");
  seletor.replaceChildren();
  const meses = [...indicadores.meses_disponiveis];
  if (!meses.includes(indicadores.mes)) meses.push(indicadores.mes);
  for (const mes of meses.sort().reverse()) {
    const opcao = el("option", { texto: nomeMes(mes) });
    opcao.value = mes;
    opcao.selected = mes === indicadores.mes;
    seletor.appendChild(opcao);
  }
}

function numeroDoResumo(rotulo, valor, detalhe, classe) {
  return el("div", { classe: `numero ${classe || ""}` }, [
    el("span", { classe: "rotulo", texto: rotulo }),
    el("strong", { texto: valor }),
    detalhe ? el("span", { classe: "detalhe", texto: detalhe }) : null,
  ]);
}

function barraDeUso(percentual) {
  const barra = el("div", { classe: "barra-uso" });
  const cheio = el("div", { classe: percentual > 100 ? "cheio passou" : "cheio" });
  cheio.style.width = `${Math.min(percentual, 100)}%`;
  barra.appendChild(cheio);
  return barra;
}

function valorLadoALado(valor, legenda) {
  return el("div", {}, [
    el("strong", { texto: valor }),
    el("span", { classe: "detalhe", texto: legenda }),
  ]);
}

// Mês em andamento: o mesmo período nos dois lados, só descrito (cor neutra, sem seta).
// Mês fechado: o gasto real contra a média, com o veredito.
function numeroDaTendencia(tend) {
  const qtd = tend.meses_anteriores.length;
  if (tend.em_andamento) {
    return el("div", { classe: "numero neutro" }, [
      el("span", { classe: "rotulo", texto: `Do dia 1 ao dia ${tend.ate_o_dia}` }),
      el("div", { classe: "lado-a-lado" }, [
        valorLadoALado(reais(tend.atual), "este mês"),
        valorLadoALado(
          reais(tend.media_anterior),
          qtd === 1 ? "mês anterior" : `média de ${qtd} meses anteriores`,
        ),
      ]),
    ]);
  }
  const rotulo = `Contra a média de ${qtd} ${qtd === 1 ? "mês anterior" : "meses anteriores"}`;
  const subiu = tend.variacao_valor > 0;
  const variacao = tend.variacao_percentual === null
    ? reais(Math.abs(tend.variacao_valor))
    : pct(Math.abs(tend.variacao_percentual));
  return numeroDoResumo(
    rotulo,
    tend.variacao_valor === 0 ? "igual" : `${subiu ? "▲" : "▼"} ${variacao} ${subiu ? "acima" : "abaixo"}`,
    `média ${reais(tend.media_anterior)}`,
    subiu ? "alta" : "baixa",
  );
}

function renderizarNumeros(ind) {
  const fin = ind.financeiro;
  const caixa = porId("resumo-numeros");
  caixa.replaceChildren();
  caixa.appendChild(numeroDoResumo(
    "Gasto no mês (itens)", reais(fin.total_itens),
    ind.mes_em_andamento ? "mês em andamento" : null,
  ));

  const tend = fin.tendencia;
  if (tend) caixa.appendChild(numeroDaTendencia(tend));
  if (fin.gasto_por_pessoa) {
    const pessoas = fin.gasto_por_pessoa;
    caixa.appendChild(numeroDoResumo(
      "Por pessoa", reais(pessoas.valor),
      pessoas.detalhado ? `${numero(pessoas.pessoas_equivalentes)} pessoas (criança conta meia)` : null,
    ));
  }
  if (fin.uso_meta) {
    const meta = fin.uso_meta;
    const bloco = numeroDoResumo(
      "Uso da meta", pct(meta.percentual_usado),
      meta.projecao_mes !== null
        ? `no ritmo atual, ${reais(meta.projecao_mes)} (${pct(meta.percentual_projetado)} da meta)`
        : `meta de ${reais(meta.meta)}`,
      meta.percentual_usado > 100 ? "alta" : "",
    );
    bloco.appendChild(barraDeUso(meta.percentual_usado));
    caixa.appendChild(bloco);
  }
  if (fin.parte_renda) {
    const renda = fin.parte_renda;
    const bloco = numeroDoResumo(
      "Parte da renda", pct(renda.percentual),
      `referência: ${pct(renda.referencia_percentual)} (${renda.referencia_classe})`,
    );
    bloco.title = `${renda.aviso} Fonte: ${renda.referencia_fonte}.`;
    caixa.appendChild(bloco);
  }
  mostrar(porId("convite-perfil"), !(fin.gasto_por_pessoa || fin.uso_meta || fin.parte_renda));
}

export function renderizarIndicadores(resposta) {
  const ind = resposta.indicadores;
  estado.mes = ind.mes;
  renderizarSeletor(ind);
  porId("resumo-titulo").textContent = `Resumo de ${nomeMes(ind.mes)}`;
  porId("resumo-texto").textContent = resposta.feedback.texto;
  mostrar(porId("aviso-simulacao"), Boolean(estado.simulacao));
  renderizarNumeros(ind);

  const temNotas = ind.financeiro.total_itens > 0;
  mostrar(porId("detalhes-mes"), temNotas);
  mostrar(porId("sem-notas-mes"), !temNotas);
  porId("sem-notas-mes").textContent = `Sem notas em ${nomeMes(ind.mes)}. Escolha outro mês.`;
  if (temNotas) renderizarDetalhes(ind);
  renderizarTendencia(ind);
}

function buscarIndicadores(mes) {
  const consulta = mes ? `?mes=${encodeURIComponent(mes)}` : "";
  if (estado.simulacao) {
    return api(`/api/indicadores/simular${consulta}`, { method: "POST", json: estado.simulacao });
  }
  return api(`/api/indicadores${consulta}`);
}

// Indicadores do mês escolhido; sem escolha, o mês atual ou, sem notas nele, o último com notas.
export async function carregarIndicadores() {
  let resposta = await buscarIndicadores(estado.mes);
  if (!resposta.ok) return resposta;
  const disponiveis = resposta.dados.indicadores.meses_disponiveis;
  if (!estado.mes && disponiveis.length && !disponiveis.includes(resposta.dados.indicadores.mes)) {
    resposta = await buscarIndicadores(disponiveis[disponiveis.length - 1]);
    if (!resposta.ok) return resposta;
  }
  renderizarIndicadores(resposta.dados);
  return resposta;
}

export async function carregarPainel() {
  const analytics = await api("/api/analytics");
  if (!analytics.ok) return;
  renderizarAnalytics(analytics.dados);
  const vazio = analytics.dados.total_notas === 0;
  mostrar(porId("oferta-exemplo"), vazio && !estado.exemplo);
  mostrar(porId("area-painel"), !vazio);
  mostrar(porId("historico-card"), !vazio);
  if (!vazio) await carregarIndicadores();
}

export function ligarPainel() {
  porId("seletor-mes").addEventListener("change", (evento) => {
    estado.mes = evento.target.value;
    carregarIndicadores();
  });
  porId("btn-fim-simulacao").addEventListener("click", () => {
    estado.simulacao = null;
    carregarIndicadores();
  });
}
