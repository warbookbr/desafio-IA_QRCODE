// Leitura da nota: link do QR Code, foto do QR Code ou câmera, e o diagnóstico da compra.
import { api, estado, linhaDeTexto, mensagemDeErro, mostrar, porId, reais, setStatus } from "./util.js";

let leitorQr = null;
let aoSalvarNota = async () => {};

function renderizarItens(itens) {
  const tbody = porId("itens-tbody");
  tbody.replaceChildren();
  for (const item of itens || []) {
    tbody.appendChild(linhaDeTexto([
      item.nome_padronizado,
      `${item.quantidade} ${item.unidade}`,
      reais(item.valor_total),
      item.categoria_financeira,
      item.classificacao_nutricional,
    ]));
  }
}

async function enviarNota(formulario) {
  const botao = porId("btn-submit");
  botao.disabled = true;
  setStatus("Buscando a nota na SEFAZ e classificando os itens...");
  try {
    const resposta = await api("/api/scan", { method: "POST", body: formulario });
    if (!resposta.ok) {
      setStatus(`Erro: ${mensagemDeErro(resposta.dados, "Falha ao processar a nota.")}`);
      return;
    }
    const nota = resposta.dados.nota;
    mostrar(porId("diagnostico-card"), true);
    porId("diagnostico-texto").textContent = nota.diagnostico_ia || "";
    renderizarItens(nota.itens);
    setStatus(resposta.dados.duplicada
      ? "Nota já registrada anteriormente (carregada do histórico)."
      : "Nota analisada e salva com sucesso!");
    await aoSalvarNota();
  } catch (erro) {
    setStatus(`Erro de conexão: ${erro.message}`);
  } finally {
    botao.disabled = false;
  }
}

async function pararCamera() {
  if (leitorQr) {
    await leitorQr.stop().catch(() => {});
    leitorQr = null;
  }
  mostrar(porId("camera-box"), false);
}

async function abrirCamera() {
  mostrar(porId("camera-box"), true);
  leitorQr = new Html5Qrcode("qr-reader");
  try {
    await leitorQr.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: 220 },
      async (texto) => {
        await pararCamera();
        porId("url-input").value = texto;
        const formulario = new FormData();
        formulario.append("url", texto);
        await enviarNota(formulario);
      },
    );
  } catch {
    setStatus("Não foi possível acessar a câmera neste dispositivo.");
    await pararCamera();
  }
}

// No modo de exemplo não se lê nota: ela iria para o banco de exemplo, não para o seu.
export function atualizarLeitura() {
  porId("scan-campos").disabled = estado.exemplo;
  mostrar(porId("scan-bloqueado"), estado.exemplo);
  if (estado.exemplo) {
    mostrar(porId("diagnostico-card"), false);
    setStatus("");
  }
}

export function ligarLeitura(depoisDeSalvar) {
  aoSalvarNota = depoisDeSalvar;
  porId("scan-form").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (estado.exemplo) return;
    const url = porId("url-input").value.trim();
    const arquivo = porId("file-input");
    const formulario = new FormData();
    if (arquivo.files.length > 0) formulario.append("file", arquivo.files[0]);
    else if (url) formulario.append("url", url);
    else {
      setStatus("Cole o link do QR Code ou selecione uma foto do QR Code.");
      return;
    }
    await enviarNota(formulario);
  });
  porId("btn-camera").addEventListener("click", abrirCamera);
  porId("btn-stop-camera").addEventListener("click", pararCamera);
}
