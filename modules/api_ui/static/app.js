let chartFinanceiro = null;
let chartNova = null;
let chartTemporal = null;
let html5Qr = null;

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const PALETA = ["#0f3d7a", "#1e88e5", "#26a69a", "#f59e0b", "#ef4444", "#8b5cf6", "#64748b"];

function setStatus(msg) {
  document.getElementById("status-msg").textContent = msg;
}

function renderTabelaItens(itens) {
  const tbody = document.getElementById("itens-tbody");
  tbody.innerHTML = "";
  for (const item of itens || []) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.nome_padronizado}</td>
      <td>${item.quantidade} ${item.unidade}</td>
      <td>${BRL.format(item.valor_total)}</td>
      <td>${item.categoria_financeira}</td>
      <td>${item.classificacao_nutricional}</td>
    `;
    tbody.appendChild(tr);
  }
}

function renderHistorico(notas) {
  const tbody = document.getElementById("historico-tbody");
  tbody.innerHTML = "";
  for (const n of notas || []) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${(n.data_emissao || "").slice(0, 10)}</td>
      <td>${n.estabelecimento}</td>
      <td>${BRL.format(n.valor_total)}</td>
      <td>${n.diagnostico_ia || ""}</td>
    `;
    tbody.appendChild(tr);
  }
}

function renderChart(canvasId, instance, type, labels, values, labelTitle) {
  if (instance) instance.destroy();
  const ctx = document.getElementById(canvasId).getContext("2d");
  return new Chart(ctx, {
    type,
    data: {
      labels,
      datasets: [{
        label: labelTitle,
        data: values,
        backgroundColor: type === "line" ? "rgba(30, 136, 229, 0.2)" : PALETA,
        borderColor: "#1e88e5",
        tension: 0.25,
        fill: type === "line",
      }],
    },
    options: { responsive: true, plugins: { legend: { position: "bottom" } } },
  });
}

async function carregarAnalytics() {
  const resp = await fetch("/api/analytics");
  if (!resp.ok) return;
  const data = await resp.json();

  document.getElementById("kpi-total").textContent = BRL.format(data.gasto_total || 0);
  document.getElementById("kpi-notas").textContent = String(data.total_notas || 0);

  chartFinanceiro = renderChart(
    "chart-financeiro", chartFinanceiro, "doughnut",
    data.por_categoria_financeira.map((x) => x.label),
    data.por_categoria_financeira.map((x) => x.total),
    "Categoria Financeira"
  );
  chartNova = renderChart(
    "chart-nova", chartNova, "doughnut",
    data.por_classificacao_nova.map((x) => x.label),
    data.por_classificacao_nova.map((x) => x.total),
    "Escala NOVA"
  );
  chartTemporal = renderChart(
    "chart-temporal", chartTemporal, "line",
    data.serie_temporal.map((x) => x.data),
    data.serie_temporal.map((x) => x.total),
    "Gasto Diário (R$)"
  );
  renderHistorico(data.notas_recentes);
}

async function enviarScan(formData) {
  const btn = document.getElementById("btn-submit");
  btn.disabled = true;
  setStatus("Extraindo NFC-e da SEFAZ e classificando itens com IA...");
  try {
    const resp = await fetch("/api/scan", { method: "POST", body: formData });
    const data = await resp.json();
    if (!resp.ok) {
      setStatus(`Erro: ${data.detail || "Falha ao processar nota."}`);
      return;
    }
    const nota = data.nota;
    document.getElementById("diagnostico-card").classList.remove("hidden");
    document.getElementById("diagnostico-texto").textContent = nota.diagnostico_ia || "";
    renderTabelaItens(nota.itens);
    setStatus(data.duplicada ? "Nota já registrada anteriormente (carregada do histórico)." : "Nota analisada e salva com sucesso!");
    await carregarAnalytics();
  } catch (err) {
    setStatus(`Erro de conexão: ${err.message}`);
  } finally {
    btn.disabled = false;
  }
}

document.getElementById("scan-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const url = document.getElementById("url-input").value.trim();
  const fileInput = document.getElementById("file-input");
  const fd = new FormData();
  if (fileInput.files.length > 0) fd.append("file", fileInput.files[0]);
  else if (url) fd.append("url", url);
  else {
    setStatus("Informe a URL da SEFAZ ou selecione uma imagem do QR Code.");
    return;
  }
  await enviarScan(fd);
});

async function pararCamera() {
  if (html5Qr) {
    await html5Qr.stop().catch(() => {});
    html5Qr = null;
  }
  document.getElementById("camera-box").classList.add("hidden");
}

document.getElementById("btn-camera").addEventListener("click", async () => {
  document.getElementById("camera-box").classList.remove("hidden");
  html5Qr = new Html5Qrcode("qr-reader");
  try {
    await html5Qr.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: 220 },
      async (decodedText) => {
        await pararCamera();
        document.getElementById("url-input").value = decodedText;
        const fd = new FormData();
        fd.append("url", decodedText);
        await enviarScan(fd);
      }
    );
  } catch (err) {
    setStatus("Não foi possível acessar a câmera neste dispositivo.");
    await pararCamera();
  }
});

document.getElementById("btn-stop-camera").addEventListener("click", pararCamera);
carregarAnalytics();
