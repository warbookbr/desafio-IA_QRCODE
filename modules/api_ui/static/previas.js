// Prévias das seções recolhidas do Resumo: uma linha calculada dos dados, com o número que
// importa no começo (no celular, até duas linhas).
import { diaDoMes } from "./resumo_detalhes.js";
import { capitalizar, nomeDoMes, pct, porId, reais } from "./util.js";

function preencher(chave, texto) {
  const previa = porId(`previa-${chave}`);
  previa.textContent = texto;
  previa.title = texto; // se a prévia for cortada no celular, o texto inteiro fica aqui
}

function previaCategorias(fin) {
  const comValor = fin.por_categoria.filter((c) => c.valor > 0).sort((a, b) => b.valor - a.valor);
  if (!comValor.length) return preencher("categorias", "Sem compras neste mês.");
  const maior = comValor[0];
  preencher("categorias", `${maior.categoria} lidera, com ${pct(maior.percentual)} (${reais(maior.valor)})`);
}

function previaNova(nut) {
  if (nut.percentual_ultraprocessados === null) {
    return preencher("nova", "Sem alimentos identificados neste mês.");
  }
  const inNatura = nut.por_grupo.find((g) => g.grupo === "In natura / Minimamente processado");
  preencher(
    "nova",
    `${pct(inNatura ? inNatura.percentual : 0)} in natura ou minimamente processados; ` +
      `ultraprocessados em ${pct(nut.percentual_ultraprocessados)}`,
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
  preencher("mes", texto);
}

// O valor vem antes do nome do item, para não ser cortado no celular.
function previaMaiores(fin) {
  const itens = fin.maiores_itens;
  if (!itens.length) return preencher("maiores", "Sem itens neste mês.");
  const resto = itens.length - 1;
  const mais = resto > 0 ? `, e mais ${resto} ${resto === 1 ? "item" : "itens"}` : "";
  preencher("maiores", `${reais(itens[0].valor)} em ${itens[0].nome}${mais}`);
}

export function renderizarPrevias(ind) {
  previaCategorias(ind.financeiro);
  previaNova(ind.nutricional);
  previaMes(ind);
  previaMaiores(ind.financeiro);
}
