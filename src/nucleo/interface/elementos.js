// Ajuda pequena para montar o DOM da tela do mês sem innerHTML (o texto entra
// sempre como texto). `el("button", { classe, texto, aoClick, ... }, filhos)`:
// "classe" vira className, "texto" vira textContent, "dados" vira data-*,
// "ao<Evento>" vira um ouvinte; o resto vira atributo (false e null ficam de fora).

export function el(tag, propriedades = {}, ...filhos) {
  const elemento = document.createElement(tag);
  for (const [chave, valor] of Object.entries(propriedades)) {
    if (valor === undefined || valor === null || valor === false) continue;
    if (chave === "classe") elemento.className = valor;
    else if (chave === "texto") elemento.textContent = valor;
    else if (chave === "dados") Object.assign(elemento.dataset, valor);
    else if (/^ao[A-Z]/.test(chave)) elemento.addEventListener(chave.slice(2).toLowerCase(), valor);
    else elemento.setAttribute(chave, valor === true ? "" : String(valor));
  }
  elemento.append(...filhos.flat().filter((filho) => filho !== null && filho !== undefined && filho !== false));
  return elemento;
}

/** Seção com título (h2 ou h3) ligado por aria-labelledby. */
export function secao(id, titulo, nivel, ...filhos) {
  return el("section", { classe: `secao secao-${id}`, "aria-labelledby": `titulo-${id}` }, el(`h${nivel}`, { id: `titulo-${id}`, texto: titulo }), ...filhos);
}

/** Lista de definições a partir de pares [termo, valor]. */
export function definicoes(pares, classe = "definicoes") {
  return el(
    "dl",
    { classe },
    pares.map(([termo, valor]) => el("div", { classe: "definicao" }, el("dt", { texto: termo }), el("dd", { texto: valor }))),
  );
}

/** Dica curta com a fonte escrita (o conteúdo educativo novo entra depois). */
export function dica({ texto, fonte }) {
  return el("aside", { classe: "dica", "aria-label": "Dica" }, el("p", { texto }), el("p", { classe: "dica-fonte", texto: `Fonte: ${fonte}` }));
}
