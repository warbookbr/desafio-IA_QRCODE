// Entrada do jogo: a tela do mês do núcleo (casa, calendário, minijogos e
// balanço), com os minijogos registrados no jogo. A tela de carregamento, o
// aviso sem WebGL e o botão de som ficam em src/nucleo/interface/entrada.js.
import { iniciarEntrada } from "./nucleo/interface/entrada.js";
import { criarRegistroDoJogo } from "./nucleo/minijogos.js";

iniciarEntrada({ registro: criarRegistroDoJogo() });
