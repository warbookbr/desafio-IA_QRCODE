// Botão de som: <button> nativo (Enter e Espaço de graça), nome acessível fixo
// "Som" e estado anunciado por aria-pressed; o estado escrito na tela fica
// escondido do leitor, que já ouve o aria-pressed. Ao ligar, toca a bolha.
import "./botao_som.css";
import { estadoDoBotao } from "../regras/botao.js";
import { RECEITA_EXEMPLO } from "../receitas.js";

export function montarBotaoSom(container, motor, documento = document) {
  const botao = documento.createElement("button");
  botao.setAttribute("type", "button");
  botao.className = "botao-som";
  const estado = documento.createElement("span");
  estado.className = "botao-som-estado";
  estado.setAttribute("aria-hidden", "true");
  botao.append("Som", estado);

  const atualizar = (ligado) => {
    const { pressionado, texto } = estadoDoBotao(ligado);
    botao.setAttribute("aria-pressed", pressionado);
    estado.textContent = texto;
  };
  atualizar(motor.ligado);
  motor.aoMudar(atualizar);

  botao.addEventListener("click", () => {
    motor.alternar();
    if (motor.ligado) motor.tocar(RECEITA_EXEMPLO);
  });

  container.append(botao);
  return botao;
}
