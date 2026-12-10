// Avisos que ocupam o lugar da cena quando ela não pode ser mostrada.

export const AVISO_SEM_WEBGL = {
  titulo: "Seu navegador não mostra gráficos 3D",
  texto:
    "A Corrida do Carrinho precisa de WebGL, que está desligado ou não existe neste navegador. " +
    "Tente atualizar o navegador, ligar a aceleração de hardware ou abrir o jogo em outro aparelho.",
};

export const AVISO_ERRO = {
  titulo: "Não foi possível abrir o jogo",
  texto: "Algo deu errado ao montar a cena. Recarregue a página para tentar de novo.",
};

export function mostrarAviso({ titulo, texto }) {
  const aviso = document.getElementById("aviso");
  const cabecalho = document.createElement("h1");
  const paragrafo = document.createElement("p");
  cabecalho.textContent = titulo;
  paragrafo.textContent = texto;
  aviso.replaceChildren(cabecalho, paragrafo);
  aviso.hidden = false;
}
