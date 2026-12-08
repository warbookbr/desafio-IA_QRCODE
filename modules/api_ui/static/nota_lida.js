// Nota lida (área Notas): o texto da nota em destaque e a tabela dos itens, com o selo da
// classificação NOVA e quem classificou cada item (modelo próprio, regras, IA externa ou
// agente, do cache ou não) e a certeza do modelo, quando houver.
import { el, mostrar, porId, quantidade, reais } from "./util.js";

// Grupo NOVA (como vem da API) -> classe da cor e nome curto do selo.
const NOVA = {
  "In natura / Minimamente processado": ["in_natura", "In natura"],
  "Ingrediente culinário processado": ["ingrediente", "Ingrediente"],
  "Alimento processado": ["processado", "Processado"],
  "Alimento ultraprocessado": ["ultraprocessado", "Ultraprocessado"],
};
const ORIGENS = {
  modelo_proprio: "Modelo próprio",
  regras: "Regras",
  ia_externa: "IA externa",
  agente: "Agente",
};
const NAO_IDENTIFICADO = "Não identificado";

const porcento = (certeza) => `${Math.round(certeza * 100)}%`;

function celulaCategoria(item) {
  if (item.categoria_financeira !== NAO_IDENTIFICADO) return el("td", { texto: item.categoria_financeira });
  return el("td", {}, [
    el("span", { texto: NAO_IDENTIFICADO }),
    el("small", { classe: "nota-explicacao", texto: "O modelo não teve certeza" }),
  ]);
}

function celulaNova(item) {
  const grupo = NOVA[item.classificacao_nutricional];
  if (grupo) return el("td", {}, [el("span", { classe: `selo selo-nova selo-nova-${grupo[0]}`, texto: grupo[1] })]);
  const texto = item.eh_alimento ? "Sem certeza" : "Não é alimento";
  return el("td", {}, [el("span", { classe: "texto-apoio", texto })]);
}

// "Modelo próprio · 92%", "Modelo próprio · cache · 92%", "Regras". O title explica tudo.
function celulaOrigem(item) {
  const origem = ORIGENS[item.origem_classificacao];
  if (!origem) return el("td", {}, [el("span", { classe: "texto-apoio", texto: "Sem registro" })]);
  const partes = [origem];
  if (item.classificacao_do_cache) partes.push("cache");
  if (item.certeza_categoria !== null && item.certeza_categoria !== undefined) {
    partes.push(porcento(item.certeza_categoria));
  }
  const selo = el("span", { classe: "selo selo-origem", texto: partes.join(" · ") });
  const detalhes = [`Classificado por: ${origem.toLowerCase()}`];
  if (item.classificacao_do_cache) detalhes.push("reaproveitado do cache, sem classificar de novo");
  if (item.certeza_categoria !== null && item.certeza_categoria !== undefined) {
    detalhes.push(`certeza da categoria: ${porcento(item.certeza_categoria)}`);
  }
  if (item.certeza_nova !== null && item.certeza_nova !== undefined && item.eh_alimento) {
    detalhes.push(`certeza da classificação NOVA: ${porcento(item.certeza_nova)}`);
  }
  selo.title = `${detalhes.join("; ")}.`;
  return el("td", {}, [selo]);
}

function linhaDoItem(item) {
  return el("tr", {}, [
    el("td", { texto: item.nome_padronizado }),
    el("td", { classe: "sem-quebra", texto: quantidade(item.quantidade, item.unidade) }),
    el("td", { classe: "sem-quebra", texto: reais(item.valor_total) }),
    celulaCategoria(item),
    celulaNova(item),
    celulaOrigem(item),
  ]);
}

export function renderizarNotaLida(nota) {
  mostrar(porId("diagnostico-card"), true);
  porId("diagnostico-titulo").textContent = `Nota lida: ${nota.estabelecimento || "mercado"}`;
  porId("diagnostico-texto").textContent = nota.diagnostico_ia || "";
  porId("itens-tbody").replaceChildren(...(nota.itens || []).map(linhaDoItem));
}
