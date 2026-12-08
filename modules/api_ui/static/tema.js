// Botão do cabeçalho que alterna entre os temas "papel e tinta" (padrão) e "contraste".
// O tema é só o atributo data-tema do <html>: as cores e fontes mudam pelas variáveis de
// tokens.css. A escolha fica no localStorage (tema_inicial.js a aplica ao abrir).
import { porId } from "./util.js";

const CHAVE = "nfce-tema";

function temaAtual() {
  return document.documentElement.dataset.tema === "contraste" ? "contraste" : "papel";
}

function atualizarBotao() {
  porId("btn-tema").setAttribute("aria-pressed", String(temaAtual() === "contraste"));
}

// `depoisDeTrocar` redesenha o que pinta em canvas (o gráfico) com as cores novas.
export function ligarTema(depoisDeTrocar) {
  atualizarBotao();
  porId("btn-tema").addEventListener("click", async () => {
    const novo = temaAtual() === "contraste" ? "papel" : "contraste";
    document.documentElement.dataset.tema = novo;
    try {
      window.localStorage.setItem(CHAVE, novo);
    } catch {
      // Sem localStorage (navegação privada restrita): o tema vale só até fechar a página.
    }
    atualizarBotao();
    await depoisDeTrocar();
  });
}
