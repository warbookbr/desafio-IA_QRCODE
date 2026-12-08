// Detalhes do mês no Resumo: para onde vai o dinheiro (uma barra por categoria),
// processamento dos alimentos (classificação NOVA), maiores gastos e o gasto por mês.
import { gastoPorMes } from "./graficos.js";
import { el, mostrar, nomeMes, pct, porId, reais } from "./util.js";

// Grupo NOVA (como vem da API) -> classe da cor e nome curto na legenda.
export const GRUPOS_NOVA = {
  "In natura / Minimamente processado": ["in_natura", "In natura ou minimamente processado"],
  "Ingrediente culinário processado": ["ingrediente", "Ingrediente culinário"],
  "Alimento processado": ["processado", "Processado"],
  "Alimento ultraprocessado": ["ultraprocessado", "Ultraprocessado"],
};

function renderizarCategorias(categorias) {
  const comValor = categorias.filter((c) => c.valor > 0).sort((a, b) => b.valor - a.valor);
  const maior = comValor.length ? comValor[0].valor : 1;
  porId("categorias-lista").replaceChildren(...comValor.map((c) => {
    const barra = el("div", { classe: "barra-categoria" });
    barra.style.width = `${(c.valor / maior) * 100}%`;
    return el("li", {}, [
      el("span", { classe: "nome", texto: c.categoria }),
      barra,
      el("span", { classe: "valor", texto: reais(c.valor) }, [
        el("span", { classe: "parte", texto: ` · ${pct(c.percentual)}` }),
      ]),
    ]);
  }));
}

function renderizarNova(nut) {
  const grupos = nut.por_grupo.filter((g) => GRUPOS_NOVA[g.grupo] && g.valor > 0);
  const barra = porId("nova-barra");
  barra.replaceChildren(...grupos.map((g) => {
    const pedaco = el("div", { classe: `nova-${GRUPOS_NOVA[g.grupo][0]}` });
    pedaco.style.width = `${g.percentual}%`;
    return pedaco;
  }));
  barra.setAttribute(
    "aria-label",
    grupos.map((g) => `${GRUPOS_NOVA[g.grupo][1]} ${pct(g.percentual)}`).join(", ") || "Sem alimentos identificados",
  );
  porId("nova-legenda").replaceChildren(...grupos.map((g) => el("li", {}, [
    el("span", { classe: `marca-cor nova-${GRUPOS_NOVA[g.grupo][0]}` }),
    el("span", { classe: "nome", texto: GRUPOS_NOVA[g.grupo][1] }),
    el("strong", { texto: pct(g.percentual) }),
  ])));

  const fora = porId("nova-fora");
  mostrar(fora, nut.nao_identificado.valor > 0);
  fora.textContent = `${reais(nut.nao_identificado.valor)} em itens não identificados ficaram fora desta conta.`;
}

// Item em bloco, o mesmo dos itens da nota: nome e valor na linha 1; o detalhe (categoria,
// média anterior), quando houver, na linha 2.
function itemDeLista(nome, valor, detalhe) {
  return el("li", { classe: "item-bloco" }, [
    el("span", { classe: "item-nome", texto: nome }),
    el("span", { classe: "item-valor", texto: valor }),
    detalhe ? el("span", { classe: "item-detalhe", texto: detalhe }) : null,
  ]);
}

// Lista vazia ganha uma linha que diz o caso, para a caixa nunca ficar vazia.
function preencherLista(id, itens, vazio) {
  const lista = porId(id);
  lista.replaceChildren(...itens);
  if (!itens.length) lista.appendChild(el("li", { classe: "item-vazio", texto: vazio }));
}

function renderizarListas(ind) {
  preencherLista(
    "maiores-itens",
    ind.financeiro.maiores_itens.map((i) => itemDeLista(i.nome, reais(i.valor), i.categoria)),
    "Sem itens neste mês.",
  );
  // Só em mês fechado: no mês em andamento, a tendência não dá veredito (o bloco some).
  const altas = ind.financeiro.tendencia ? ind.financeiro.tendencia.maiores_altas : [];
  preencherLista("maiores-altas", altas.map((a) => itemDeLista(
    a.categoria, `+${reais(a.variacao_valor)}`, `média anterior ${reais(a.media_anterior)}`,
  )), "");
  mostrar(porId("altas-bloco"), altas.length > 0);
  preencherLista(
    "ultra-itens",
    ind.nutricional.ultraprocessados_que_mais_pesam.map((i) => itemDeLista(i.nome, reais(i.valor))),
    "Nenhum ultraprocessado neste mês.",
  );
}

export function renderizarDetalhes(ind) {
  renderizarCategorias(ind.financeiro.por_categoria);
  renderizarNova(ind.nutricional);
  renderizarListas(ind);
}

// Dia de hoje no mês em andamento (o da tendência ou da meta, que vêm do servidor).
export function diaDoMes(fin) {
  if (fin.tendencia && fin.tendencia.ate_o_dia) return fin.tendencia.ate_o_dia;
  if (fin.uso_meta && fin.uso_meta.mes_em_andamento) return fin.uso_meta.dias_passados;
  return new Date().getDate();
}

// O gráfico e os limites aparecem mesmo num mês sem notas.
export function renderizarGraficoMensal(ind) {
  porId("limites").replaceChildren(...ind.limites.map((texto) => el("li", { texto })));
  const serie = ind.serie_mensal || [];
  porId("chart-mensal").setAttribute(
    "aria-label",
    `Gasto por mês até ${nomeMes(ind.mes)}: ` +
      serie.map((p) => `${nomeMes(p.mes)} ${reais(p.total_itens)}`).join("; "),
  );
  gastoPorMes("chart-mensal", serie, ind.mes, ind.mes_em_andamento ? diaDoMes(ind.financeiro) : null);
}
