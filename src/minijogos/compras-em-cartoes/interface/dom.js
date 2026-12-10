// Ajudante de DOM da tela: cria um elemento com atributos e filhos.

/**
 * `elemento(documento, "button", { class: "x", type: "button" }, "texto", filho)`.
 * Atributo null ou false fica de fora; filho null ou false é ignorado.
 */
export function elemento(documento, tag, atributos = {}, ...filhos) {
  const novo = documento.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (valor === null || valor === false || valor === undefined) continue;
    novo.setAttribute(nome, valor === true ? "" : String(valor));
  }
  novo.append(...filhos.filter((filho) => filho !== null && filho !== false && filho !== undefined));
  return novo;
}
