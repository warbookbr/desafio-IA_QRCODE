// Ícones próprios da interface, em SVG de 24 x 24, traço de 2 px com pontas
// redondas e preenchimento suave na cor do ícone (currentColor). Desenhados
// para este jogo; guia em docs/frentes/mundo-e-interface-guia.md.

const CAMINHOS = {
  dinheiro:
    '<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity=".18"/><circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.2c-.5-.8-1.5-1.3-2.6-1.3-1.5 0-2.6.8-2.6 2s1 1.6 2.6 2 2.7.9 2.7 2.1-1.2 2-2.7 2c-1.2 0-2.2-.5-2.7-1.3M12 6.4v1.5M12 16v1.6"/>',
  saude:
    '<path d="M12 20s-7.5-4.6-7.5-10.1A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" fill="currentColor" fill-opacity=".18"/><path d="M12 20s-7.5-4.6-7.5-10.1A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"/><path d="M7.5 12.2h2.4l1.2-2 1.8 4 1.2-2h2.4"/>',
  energia: '<path d="M13.2 3.5 5.8 13.2h5.6l-1 7.3 7.8-10h-5.8l.8-7Z" fill="currentColor" fill-opacity=".22"/><path d="M13.2 3.5 5.8 13.2h5.6l-1 7.3 7.8-10h-5.8l.8-7Z"/>',
  bemEstar:
    '<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity=".18"/><circle cx="12" cy="12" r="8.5"/><path d="M8.4 13.6c.8 1.5 2.1 2.3 3.6 2.3s2.8-.8 3.6-2.3"/><path d="M9.2 9.6h.01M14.8 9.6h.01" stroke-width="2.6"/>',
  reserva:
    '<path d="M6.5 9.5h11a1.5 1.5 0 0 1 1.5 1.5v6.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 17.5V11a1.5 1.5 0 0 1 1.5-1.5Z" fill="currentColor" fill-opacity=".18"/><path d="M6.5 9.5h11a1.5 1.5 0 0 1 1.5 1.5v6.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 17.5V11a1.5 1.5 0 0 1 1.5-1.5Z"/><path d="M8 9.5V7.8A1.8 1.8 0 0 1 9.8 6h4.4A1.8 1.8 0 0 1 16 7.8v1.7M10 3.8h4M12 13v3"/>',
  calendario:
    '<rect x="4" y="5.5" width="16" height="14.5" rx="3" fill="currentColor" fill-opacity=".14"/><rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  sino: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.8H5l1.5-1.8Z" fill="currentColor" fill-opacity=".18"/><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.8H5l1.5-1.8Z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  caixa: '<path d="M4.5 8 12 4l7.5 4v8L12 20l-7.5-4Z" fill="currentColor" fill-opacity=".18"/><path d="M4.5 8 12 4l7.5 4v8L12 20l-7.5-4Z"/><path d="m4.5 8 7.5 4 7.5-4M12 12v8"/>',
  carrinho: '<path d="M3.5 5h2.2l2 10h9.6l1.7-7H7" fill="none"/><path d="M7.4 8h11.6l-1.7 7H8.9Z" fill="currentColor" fill-opacity=".18"/><circle cx="9.5" cy="18.5" r="1.3"/><circle cx="16.5" cy="18.5" r="1.3"/>',
  folha: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z" fill="currentColor" fill-opacity=".2"/><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z"/><path d="M5 19 13 11"/>',
  casa: '<path d="M4.5 11 12 4.5l7.5 6.5V19a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1Z" fill="currentColor" fill-opacity=".18"/><path d="M4.5 11 12 4.5l7.5 6.5V19a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1Z"/><path d="M10 20v-5h4v5"/>',
  menu: '<path d="M5 7.5h14M5 12h14M5 16.5h14"/>',
  fechar: '<path d="m7 7 10 10M17 7 7 17"/>',
  avancar: '<path d="m6 6.5 6 5.5-6 5.5M12.5 6.5l6 5.5-6 5.5"/>',
  melhorar: '<path d="M12 19V6.5M6.5 11.5 12 6l5.5 5.5"/><path d="M6 20h12"/>',
  todos: '<path d="M8 17V9M4.5 12 8 8.5l3.5 3.5M16 17V9M12.5 12 16 8.5l3.5 3.5"/><path d="M4 20h16"/>',
  alerta: '<path d="M12 4.5 20.5 19h-17L12 4.5Z" fill="currentColor" fill-opacity=".2"/><path d="M12 4.5 20.5 19h-17L12 4.5Z"/><path d="M12 10v4M12 16.6v.01"/>',
  recomecar: '<path d="M5.5 12a6.5 6.5 0 1 0 2-4.7"/><path d="M5 4.5v3.8h3.8"/>',
  som: '<path d="M5 9.5h3l4.5-4v13l-4.5-4H5Z" fill="currentColor" fill-opacity=".18"/><path d="M5 9.5h3l4.5-4v13l-4.5-4H5Z"/><path d="M16 9a4.2 4.2 0 0 1 0 6M18.5 6.5a7.6 7.6 0 0 1 0 11"/>',
  estrela: '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6Z" fill="currentColor" fill-opacity=".2"/><path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6Z"/>',
};

/** Elemento <svg> de um ícone, escondido do leitor de tela (o texto ao lado dá o nome). */
export function icone(nome, documento = document) {
  const caixa = documento.createElement("span");
  caixa.className = `icone icone-${nome}`;
  caixa.setAttribute("aria-hidden", "true");
  caixa.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">${CAMINHOS[nome]}</svg>`;
  return caixa;
}

export const NOMES_DOS_ICONES = Object.freeze(Object.keys(CAMINHOS));
