// Prévias das seções recolhidas do Resumo: uma linha calculada dos dados e uma silhueta
// apagada do gráfico (só decorativa: aria-hidden, some quando a seção abre).
import { diaDoMes, GRUPOS_NOVA } from "./resumo_detalhes.js";
import { capitalizar, el, nomeDoMes, pct, porId, reais } from "./util.js";

// Linhas horizontais (categorias e maiores gastos), proporcionais ao maior valor.
function linhas(valores, classe) {
  const maior = Math.max(...valores, 0) || 1;
  return el("span", { classe: `silhueta-linhas ${classe}` }, valores.map((v) => {
    const linha = el("span");
    linha.style.width = `${(v / maior) * 100}%`;
    return linha;
  }));
}

function preencher(chave, texto, silhueta) {
  const previa = porId(`previa-${chave}`);
  previa.textContent = texto;
  previa.title = texto; // no celular a prévia é cortada com reticências
  porId(`silhueta-${chave}`).replaceChildren(...(silhueta ? [silhueta] : []));
}

function previaCategorias(fin) {
  const comValor = fin.por_categoria.filter((c) => c.valor > 0).sort((a, b) => b.valor - a.valor);
  if (!comValor.length) return preencher("categorias", "Sem compras neste mês.");
  const maior = comValor[0];
  preencher(
    "categorias",
    `${maior.categoria} lidera, com ${pct(maior.percentual)} (${reais(maior.valor)})`,
    linhas(comValor.slice(0, 6).map((c) => c.valor), "silhueta-destaque"),
  );
}

function previaNova(nut) {
  if (nut.percentual_ultraprocessados === null) {
    return preencher("nova", "Sem alimentos identificados neste mês.");
  }
  const grupo = (nome) => nut.por_grupo.find((g) => g.grupo === nome);
  const inNatura = grupo("In natura / Minimamente processado");
  const grupos = nut.por_grupo.filter((g) => GRUPOS_NOVA[g.grupo] && g.valor > 0);
  const pilha = el("span", { classe: "silhueta-pilha" }, grupos.map((g) => {
    const pedaco = el("span", { classe: `nova-${GRUPOS_NOVA[g.grupo][0]}` });
    pedaco.style.width = `${g.percentual}%`;
    return pedaco;
  }));
  preencher(
    "nova",
    `${pct(inNatura ? inNatura.percentual : 0)} in natura ou minimamente processados; ` +
      `ultraprocessados em ${pct(nut.percentual_ultraprocessados)}`,
    pilha,
  );
}

// "Dezembro, até o dia 8: R$ 178,28. Novembro fechou em R$ 280,02".
function previaMes(ind) {
  const serie = ind.serie_mensal || [];
  const indice = serie.findIndex((p) => p.mes === ind.mes);
  const atual = indice >= 0 ? serie[indice] : null;
  const mes = capitalizar(nomeDoMes(ind.mes));
  let texto;
  if (!atual || atual.total_itens <= 0) texto = `${mes}: sem compras`;
  else if (ind.mes_em_andamento) {
    texto = `${mes}, até o dia ${diaDoMes(ind.financeiro)}: ${reais(atual.total_itens)}`;
  } else texto = `${mes} fechou em ${reais(atual.total_itens)}`;
  const anterior = indice > 0 ? serie[indice - 1] : null;
  if (anterior) texto += `. ${capitalizar(nomeDoMes(anterior.mes))} fechou em ${reais(anterior.total_itens)}`;
  const ate = indice >= 0 ? serie.slice(Math.max(0, indice - 5), indice + 1) : serie.slice(-6);
  const maior = Math.max(...ate.map((p) => p.total_itens), 0) || 1;
  const colunas = el("span", { classe: "silhueta-colunas" }, ate.map((p) => {
    const coluna = el("span", { classe: p.mes === ind.mes ? "escolhida" : "" });
    coluna.style.height = `${Math.max((p.total_itens / maior) * 100, 4)}%`;
    return coluna;
  }));
  preencher("mes", texto, ate.length ? colunas : null);
}

function previaMaiores(fin) {
  const itens = fin.maiores_itens;
  if (!itens.length) return preencher("maiores", "Sem itens neste mês.");
  const resto = itens.length - 1;
  const mais = resto > 0 ? `, e mais ${resto} ${resto === 1 ? "item" : "itens"}` : "";
  preencher(
    "maiores",
    `${itens[0].nome}, ${reais(itens[0].valor)}${mais}`,
    linhas(itens.map((i) => i.valor), "silhueta-tinta"),
  );
}

export function renderizarPrevias(ind) {
  previaCategorias(ind.financeiro);
  previaNova(ind.nutricional);
  previaMes(ind);
  previaMaiores(ind.financeiro);
}
