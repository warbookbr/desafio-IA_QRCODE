// Entrada do painel: liga as áreas e carrega os dados. Cada parte fica no seu arquivo:
// navegacao.js (troca de área pelo hash), tema_inicial.js e tema.js (temas), ajuda.js (os
// "?"), resumo.js, resumo_detalhes.js, camadas.js e previas.js (área Resumo), leitura.js e
// notas.js (área Notas), perfil.js e perfil_numeros.js (área Perfil da casa), exemplos.js
// (dados de exemplo), graficos.js (Chart.js) e util.js.
import { ligarAjuda } from "./ajuda.js";
import { ligarCamadas } from "./camadas.js";
import { iniciarExemplos, ligarExemplos } from "./exemplos.js";
import { redesenharGrafico } from "./graficos.js";
import { atualizarLeitura, ligarLeitura } from "./leitura.js";
import { ligarNavegacao } from "./navegacao.js";
import { renderizarNotas } from "./notas.js";
import { carregarPerfil, ligarPerfil, mostrarResultadoPerfil } from "./perfil.js";
import { carregarResumo, ligarResumo } from "./resumo.js";
import { ligarTema } from "./tema.js";
import { api } from "./util.js";

// Notas e Resumo partem da mesma consulta: o histórico e o total ficam em Notas;
// o Resumo mostra só o mês.
async function recarregarPainel() {
  const analytics = await api("/api/analytics");
  if (!analytics.ok) return;
  renderizarNotas(analytics.dados);
  await carregarResumo(analytics.dados);
}

async function recarregarTudo() {
  atualizarLeitura();
  await carregarPerfil();
  await recarregarPainel();
}

ligarNavegacao();
ligarTema(redesenharGrafico);
ligarAjuda();
// O canvas oculto tem tamanho zero: ao abrir "Gasto por mês", o gráfico é redesenhado.
ligarCamadas((chave) => { if (chave === "mes") redesenharGrafico(); });
ligarLeitura(recarregarPainel);
ligarResumo(mostrarResultadoPerfil);
ligarPerfil();
ligarExemplos(recarregarTudo);

// As fontes locais carregam antes do gráfico, que desenha o texto no canvas.
await document.fonts.ready;
await iniciarExemplos();
await recarregarTudo();
