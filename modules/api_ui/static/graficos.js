// Gráfico do gasto por mês (Chart.js local, em static/vendor). As cores, a fonte e os
// tamanhos vêm das variáveis CSS de tokens.css: nenhuma cor fica escrita aqui.
import { mesCurto, porId, reais } from "./util.js";

let grafico = null;

// Valor de uma variável CSS (por exemplo, "--cor-destaque").
export function variavel(nome) {
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
}

const medida = (nome) => parseFloat(variavel(nome));

// Sem animação: os números aparecem de uma vez (e os screenshots da auditoria saem completos).
Chart.defaults.animation = false;

// Rótulo de cada barra, embaixo dela: o mês, o valor e, no mês em andamento, até que dia.
function rotulo(ponto, comAno, escolhido, ateODia) {
  const linhas = [mesCurto(ponto.mes, comAno), reais(ponto.total_itens)];
  if (ponto.mes === escolhido && ateODia) linhas.push(`até dia ${ateODia}`);
  return linhas;
}

let ultimoPedido = null;

// Redesenha com o último pedido (por exemplo, quando a seção do gráfico abre: o canvas
// oculto tem tamanho zero). Espera a fonte carregar, porque o canvas não a troca sozinho.
export async function redesenharGrafico() {
  if (!ultimoPedido) return;
  await document.fonts.load(`${variavel("--texto-pequeno")} ${variavel("--fonte")}`);
  gastoPorMes(...ultimoPedido);
}

// Barras do gasto (soma dos itens) de cada mês; o mês escolhido fica em destaque.
export function gastoPorMes(id, serie, mesEscolhido, ateODia) {
  ultimoPedido = [id, serie, mesEscolhido, ateODia];
  if (grafico) grafico.destroy();
  const comAno = new Set(serie.map((p) => p.mes.slice(0, 4))).size > 1;
  const indiceEscolhido = serie.findIndex((p) => p.mes === mesEscolhido);
  const tinta = variavel("--cor-texto");
  const secundario = variavel("--cor-texto-secundario");
  grafico = new Chart(porId(id), {
    type: "bar",
    data: {
      labels: serie.map((p) => rotulo(p, comAno, mesEscolhido, ateODia)),
      datasets: [{
        label: "Gasto no mês",
        data: serie.map((p) => p.total_itens),
        backgroundColor: serie.map((p) => variavel(
          p.mes === mesEscolhido ? "--cor-destaque" : "--cor-barra-anterior",
        )),
        categoryPercentage: 0.8,
        barPercentage: 0.9,
        // Com poucos meses, as barras não viram blocos.
        maxBarThickness: medida("--largura-maxima-barra-grafico"),
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: variavel("--cor-dica-fundo"),
          titleColor: variavel("--cor-dica-texto"),
          bodyColor: variavel("--cor-dica-texto"),
          titleFont: { family: variavel("--fonte") },
          bodyFont: { family: variavel("--fonte") },
          callbacks: {
            title: (itens) => itens[0].label.split(",")[0],
            label: (ctx) => ` ${reais(ctx.parsed.y)}`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { color: tinta, width: medida("--borda-fina") },
          ticks: {
            color: (ctx) => (ctx.index === indiceEscolhido ? tinta : secundario),
            font: { family: variavel("--fonte"), size: medida("--texto-pequeno") },
            maxRotation: 0,
          },
        },
        y: { display: false, beginAtZero: true },
      },
    },
  });
}
