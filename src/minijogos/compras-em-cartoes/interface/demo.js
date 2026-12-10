// Página de demonstração da tela, fora do fluxo do jogo: abre pelo `npm run dev`
// em /desafio-IA_QRCODE/src/minijogos/compras-em-cartoes/interface/demo.html?semente=7
// e é a página dos testes de navegador. O estado do mês imita a sobra do núcleo;
// só a semente muda a partida. O resultado aparece num <pre> e em window.__resultado.
import { VERSAO_CONTRATO } from "../../../nucleo/contrato/index.js";
import { montarBotaoSom } from "../../../compartilhado/som/interface/botao_som.js";
import { criarMotorDeSom } from "../../../compartilhado/som/motor.js";
import { criarPartida } from "../regras/partida.js";
import { montarCompras } from "./compras.js";
import { aplicarPaleta } from "./cores.js";

const semente = Number.parseInt(new URLSearchParams(window.location.search).get("semente") ?? "1", 10);
const criada = criarPartida({ versaoContrato: VERSAO_CONTRATO, mes: 1, semente, saldoCentavos: 140500, saude: 60, energia: 100 });
const saida = document.getElementById("resultado");
aplicarPaleta(document.body);

if (!criada.ok) {
  saida.textContent = criada.erros.join("\n");
  saida.hidden = false;
} else {
  const motor = criarMotorDeSom();
  montarBotaoSom(document.getElementById("som"), motor);
  const { terminou } = montarCompras(document.getElementById("compras"), criada.partida, {
    motor,
    aoTerminar: (resultado) => {
      window.__resultadoDoCallback = resultado;
      window.__chamadasDoCallback = (window.__chamadasDoCallback ?? 0) + 1;
    },
  });
  terminou.then((resultado) => {
    window.__resultado = resultado;
    saida.textContent = JSON.stringify(resultado, null, 2);
    saida.hidden = false;
  });
}
