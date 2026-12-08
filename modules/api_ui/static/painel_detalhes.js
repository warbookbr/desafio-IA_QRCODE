// Detalhes do mês: para onde vai o dinheiro, ultraprocessados, maiores gastos e gráficos.
import { CORES_NOVA, rosca, tendenciaMensal } from "./graficos.js";
import { el, mostrar, nomeMes, pct, porId, reais } from "./util.js";

const FATIAS = [
  ["essenciais", "Essenciais", "Alimentação básica, hortifruti, carnes, laticínios e padaria, limpeza"],
  ["dispensaveis", "Dispensáveis", "Lanches, doces e bebidas"],
  ["outros", "Outros", "Utilidades e outros"],
  ["nao_identificado", "Não identificado", "Itens que o classificador não reconheceu"],
];

const FAIXAS = {
  bom: { nome: "Bom", regra: "até 20% do valor em alimentos" },
  atencao: { nome: "Atenção", regra: "de 20% a 40% do valor em alimentos" },
  alto: { nome: "Alto", regra: "acima de 40% do valor em alimentos" },
};

function renderizarDivisao(divisao) {
  const barra = porId("divisao-barra");
  const lista = porId("divisao-lista");
  barra.replaceChildren();
  lista.replaceChildren();
  for (const [chave, nome, explicacao] of FATIAS) {
    const fatia = divisao[chave];
    if (!fatia || fatia.valor <= 0) continue;
    const pedaco = el("span", { classe: `fatia fatia-${chave}` });
    pedaco.style.width = `${fatia.percentual}%`;
    barra.appendChild(pedaco);
    lista.appendChild(el("li", {}, [
      el("span", { classe: `marca fatia-${chave}` }),
      el("span", { classe: "nome", texto: nome }),
      el("strong", { texto: `${reais(fatia.valor)} · ${pct(fatia.percentual)}` }),
      el("small", { texto: explicacao }),
    ]));
  }
}

function itemDeLista(nome, valor, detalhe) {
  return el("li", {}, [
    el("span", { classe: "nome", texto: nome }),
    el("strong", { texto: valor }),
    detalhe ? el("small", { texto: detalhe }) : null,
  ]);
}

function renderizarUltra(nut) {
  const caixa = porId("ultra-faixa");
  const detalhes = porId("ultra-detalhes");
  caixa.replaceChildren();
  detalhes.replaceChildren();

  if (nut.faixa_ultraprocessados) {
    const faixa = FAIXAS[nut.faixa_ultraprocessados];
    caixa.className = `faixa-ultra faixa-${nut.faixa_ultraprocessados}`;
    caixa.appendChild(el("strong", { classe: "valor", texto: pct(nut.percentual_ultraprocessados) }));
    caixa.appendChild(el("span", { classe: "selo", texto: faixa.nome }));
    caixa.appendChild(el("small", { texto: `Faixa ${faixa.nome.toLowerCase()}: ${faixa.regra}.` }));
    const regua = el("div", { classe: "regua" });
    const ponteiro = el("span", { classe: "ponteiro" });
    ponteiro.style.left = `${Math.min(nut.percentual_ultraprocessados, 100)}%`;
    regua.appendChild(ponteiro);
    caixa.appendChild(regua);
  } else {
    caixa.className = "faixa-ultra";
    caixa.appendChild(el("small", { texto: "Sem alimentos identificados neste mês." }));
  }

  if (nut.tendencia) {
    const pontos = nut.tendencia.variacao_pontos;
    const direcao = pontos > 0 ? "acima" : pontos < 0 ? "abaixo" : "igual à";
    detalhes.appendChild(itemDeLista(
      "Contra os meses anteriores",
      pontos === 0 ? "sem mudança" : `${pct(Math.abs(pontos)).replace("%", "")} pontos ${direcao}`,
      `média anterior ${pct(nut.tendencia.media_anterior)}`,
    ));
  }
  if (nut.hortifruti_in_natura && nut.hortifruti_in_natura.valor > 0) {
    const sinal = itemDeLista(
      "Frutas, verduras e legumes in natura",
      pct(nut.hortifruti_in_natura.percentual),
      `${reais(nut.hortifruti_in_natura.valor)} do valor em alimentos`,
    );
    sinal.classList.add("positivo");
    detalhes.appendChild(sinal);
  }
  if (nut.nao_identificado.valor > 0) {
    detalhes.appendChild(itemDeLista(
      "Ficou de fora (não identificado)", reais(nut.nao_identificado.valor),
      "não entra na base da escala NOVA",
    ));
  }
}

function renderizarListas(ind) {
  const maiores = porId("maiores-itens");
  maiores.replaceChildren();
  for (const item of ind.financeiro.maiores_itens) {
    maiores.appendChild(itemDeLista(item.nome, reais(item.valor), item.categoria));
  }

  const altas = porId("maiores-altas");
  altas.replaceChildren();
  const listaAltas = ind.financeiro.tendencia ? ind.financeiro.tendencia.maiores_altas : [];
  for (const alta of listaAltas) {
    altas.appendChild(itemDeLista(
      alta.categoria, `+${reais(alta.variacao_valor)}`,
      alta.projecao === null
        ? `média anterior ${reais(alta.media_anterior)}`
        : `projeção ${reais(alta.projecao)}; média anterior ${reais(alta.media_anterior)}`,
    ));
  }
  mostrar(porId("altas-titulo"), listaAltas.length > 0);

  const ultra = porId("ultra-itens");
  ultra.replaceChildren();
  for (const item of ind.nutricional.ultraprocessados_que_mais_pesam) {
    ultra.appendChild(itemDeLista(item.nome, reais(item.valor), item.categoria));
  }
  if (!ind.nutricional.ultraprocessados_que_mais_pesam.length) {
    ultra.appendChild(el("li", { classe: "positivo", texto: "Nenhum ultraprocessado neste mês." }));
  }
}

function renderizarLimites(limites) {
  const lista = porId("limites");
  lista.replaceChildren(...limites.map((texto) => el("li", { texto })));
}

export function renderizarDetalhes(ind) {
  renderizarDivisao(ind.financeiro.divisao);
  renderizarUltra(ind.nutricional);
  renderizarListas(ind);

  const categorias = ind.financeiro.por_categoria;
  rosca("chart-categorias", categorias.map((c) => c.categoria), categorias.map((c) => c.valor));
  const grupos = ind.nutricional.por_grupo;
  rosca(
    "chart-nova",
    grupos.map((g) => g.grupo),
    grupos.map((g) => g.valor),
    grupos.map((g) => CORES_NOVA[g.grupo] || "#64748b"),
  );
}

// Tendência e limites aparecem mesmo num mês sem notas.
export function renderizarTendencia(ind) {
  renderizarLimites(ind.limites);
  const serie = ind.serie_mensal || [];
  porId("chart-mensal").setAttribute(
    "aria-label",
    `Gasto por mês até ${nomeMes(ind.mes)}: ` +
      serie.map((p) => `${nomeMes(p.mes)} ${reais(p.total_itens)}`).join("; "),
  );
  tendenciaMensal("chart-mensal", serie, ind.mes);
}
