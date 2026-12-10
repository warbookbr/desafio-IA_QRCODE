// Estado do botão de som: aria-pressed para o leitor de tela e o texto que
// aparece na tela (escondido do leitor, que já ouve o aria-pressed).

export function estadoDoBotao(ligado) {
  return { pressionado: ligado ? "true" : "false", texto: ligado ? "ligado" : "desligado" };
}
