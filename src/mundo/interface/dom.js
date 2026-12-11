// Atalhos para montar o DOM da interface, com texto sempre por textContent.

/** Cria um elemento: el("button", { class: "x", type: "button" }, filho1, "texto"). */
export function el(tag, atributos = {}, ...filhos) {
  const elemento = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (valor === false || valor === null || valor === undefined) continue;
    if (nome === "class") elemento.className = valor;
    else if (nome === "texto") elemento.textContent = valor;
    else if (nome.startsWith("on")) elemento.addEventListener(nome.slice(2), valor);
    else elemento.setAttribute(nome, valor === true ? "" : valor);
  }
  for (const filho of filhos.flat()) if (filho !== null && filho !== undefined && filho !== false) elemento.append(filho);
  return elemento;
}

/** Elementos que recebem foco pelo Tab, visíveis, dentro de `raiz`. */
export function focaveis(raiz) {
  return [...raiz.querySelectorAll("button, [href], input, select, [tabindex]:not([tabindex='-1'])")].filter(
    (e) => !e.disabled && !e.closest("[hidden]") && e.getClientRects().length > 0,
  );
}

/**
 * Prende o Tab dentro de `raiz` (diálogo modal). Com o foco num elemento de
 * dentro que não está na ordem do Tab (o título do urgente, com tabindex -1),
 * Tab vai para o primeiro e Shift+Tab para o último. Devolve a função que solta.
 */
export function prenderFoco(raiz) {
  const aoTeclar = (evento) => {
    if (evento.key !== "Tab") return;
    const lista = focaveis(raiz);
    if (lista.length === 0) return;
    const [primeiro, ultimo] = [lista[0], lista.at(-1)];
    const naOrdem = lista.includes(document.activeElement);
    if (evento.shiftKey && (document.activeElement === primeiro || !naOrdem)) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && (document.activeElement === ultimo || !naOrdem)) {
      evento.preventDefault();
      primeiro.focus();
    }
  };
  document.addEventListener("keydown", aoTeclar, true);
  return () => document.removeEventListener("keydown", aoTeclar, true);
}
