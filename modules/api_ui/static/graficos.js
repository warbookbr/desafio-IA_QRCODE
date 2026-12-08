// Gráficos do painel (Chart.js local, em static/vendor). Um gráfico por canvas.
import { mesCurto, pct, porId, reais } from "./util.js";

const PALETA = ["#0f3d7a", "#1e88e5", "#26a69a", "#f59e0b", "#ef4444", "#8b5cf6", "#64748b", "#a16207", "#0e7490"];

export const CORES_NOVA = {
  "In natura / Minimamente processado": "#2e7d32",
  "Ingrediente culinário processado": "#a3a635",
  "Alimento processado": "#f59e0b",
  "Alimento ultraprocessado": "#d32f2f",
};

const graficos = {};

// Sem animação: os números aparecem de uma vez (e os screenshots da auditoria saem completos).
Chart.defaults.animation = false;

function desenhar(id, config) {
  if (graficos[id]) graficos[id].destroy();
  graficos[id] = new Chart(porId(id), config);
}

const legendaEmbaixo = { position: "bottom", labels: { boxWidth: 12, padding: 10 } };

export function rosca(id, rotulos, valores, cores) {
  desenhar(id, {
    type: "doughnut",
    data: {
      labels: rotulos,
      datasets: [{ data: valores, backgroundColor: cores || PALETA, borderWidth: 1 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: legendaEmbaixo,
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${reais(ctx.parsed)}` } },
      },
    },
  });
}

// Barras: gasto (soma dos itens) por mês; linha: parte de ultraprocessados (eixo à direita).
export function tendenciaMensal(id, serie, mesEscolhido) {
  const rotulos = serie.map((p) => mesCurto(p.mes));
  desenhar(id, {
    type: "bar",
    data: {
      labels: rotulos,
      datasets: [
        {
          type: "bar",
          label: "Gasto no mês (R$)",
          data: serie.map((p) => p.total_itens),
          backgroundColor: serie.map((p) => (p.mes === mesEscolhido ? "#0f3d7a" : "#90b4e0")),
          yAxisID: "y",
          order: 2,
        },
        {
          type: "line",
          label: "Ultraprocessados (% dos alimentos)",
          data: serie.map((p) => p.percentual_ultraprocessados),
          borderColor: "#d32f2f",
          backgroundColor: "#d32f2f",
          spanGaps: true,
          yAxisID: "y2",
          order: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: legendaEmbaixo,
        tooltip: {
          callbacks: {
            label: (ctx) =>
              ctx.dataset.yAxisID === "y2"
                ? ` Ultraprocessados: ${ctx.parsed.y === null ? "sem dado" : pct(ctx.parsed.y)}`
                : ` Gasto: ${reais(ctx.parsed.y)}`,
          },
        },
      },
      scales: {
        y: { beginAtZero: true, ticks: { callback: (v) => reais(v).replace(",00", "") } },
        y2: {
          position: "right",
          beginAtZero: true,
          suggestedMax: 50,
          grid: { drawOnChartArea: false },
          ticks: { callback: (v) => `${v}%` },
        },
      },
    },
  });
}
