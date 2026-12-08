// Leitura da nota (área Notas): abas "Colar link", "Enviar foto" e "Usar a câmera", e o
// resultado da nota lida.
import { api, estado, linhaDeTexto, mensagemDeErro, mostrar, porId, reais, setStatus } from "./util.js";

const ABAS = ["link", "foto", "camera"];
const SEM_FOTO = "Nenhuma foto escolhida. Use uma foto nítida do QR Code.";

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

function botoesDeEnvio() {
  return [porId("btn-submit"), porId("btn-enviar-foto")];
}

async function enviarNota(formulario) {
  const botoes = botoesDeEnvio();
  for (const botao of botoes) botao.disabled = true;
  setStatus("Buscando a nota na SEFAZ e classificando os itens...");
  try {
    const resposta = await api("/api/scan", { method: "POST", body: formulario });
    if (!resposta.ok) {
      setStatus(`Erro: ${mensagemDeErro(resposta.dados, "Falha ao processar a nota.")}`);
      return;
    }
    const nota = resposta.dados.nota;
    mostrar(porId("diagnostico-card"), true);
    porId("diagnostico-titulo").textContent = `Nota lida: ${nota.estabelecimento || "mercado"}`;
    porId("diagnostico-texto").textContent = nota.diagnostico_ia || "";
    renderizarItens(nota.itens);
    setStatus(resposta.dados.duplicada
      ? "Esta nota já estava registrada (carregada do histórico)."
      : "Nota lida e salva.");
    await aoSalvarNota();
  } catch (erro) {
    setStatus(`Erro de conexão: ${erro.message}`);
  } finally {
    porId("btn-submit").disabled = false;
    porId("btn-enviar-foto").disabled = porId("file-input").files.length === 0;
  }
}

async function pararCamera() {
  if (leitorQr) {
    await leitorQr.stop().catch(() => {});
    leitorQr = null;
  }
  mostrar(porId("camera-box"), false);
  mostrar(porId("btn-camera"), true);
}

async function abrirCamera() {
  mostrar(porId("camera-box"), true);
  mostrar(porId("btn-camera"), false);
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

function abaAtiva() {
  return ABAS.find((aba) => porId(`aba-${aba}`).getAttribute("aria-selected") === "true");
}

function escolherAba(escolhida, focar = false) {
  for (const aba of ABAS) {
    const botao = porId(`aba-${aba}`);
    const ativa = aba === escolhida;
    botao.setAttribute("aria-selected", String(ativa));
    botao.tabIndex = ativa ? 0 : -1;
    porId(`painel-${aba}`).hidden = !ativa;
    if (ativa && focar) botao.focus();
  }
  if (escolhida !== "camera") pararCamera();
}

// Setas do teclado movem entre as abas (padrão de abas acessíveis).
function teclaNasAbas(evento) {
  const passo = { ArrowRight: 1, ArrowLeft: -1 }[evento.key];
  if (!passo) return;
  const indice = ABAS.indexOf(abaAtiva());
  escolherAba(ABAS[(indice + passo + ABAS.length) % ABAS.length], true);
}

function aoEscolherFoto() {
  const arquivo = porId("file-input").files[0];
  porId("foto-nome").textContent = arquivo ? `Foto escolhida: ${arquivo.name}` : SEM_FOTO;
  porId("btn-enviar-foto").disabled = !arquivo;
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
  for (const aba of ABAS) porId(`aba-${aba}`).addEventListener("click", () => escolherAba(aba));
  document.querySelector(".abas").addEventListener("keydown", teclaNasAbas);
  porId("file-input").addEventListener("change", aoEscolherFoto);

  porId("scan-form").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (estado.exemplo) return;
    const formulario = new FormData();
    if (abaAtiva() === "foto") {
      const arquivo = porId("file-input").files[0];
      if (!arquivo) {
        setStatus("Escolha uma foto do QR Code.");
        return;
      }
      formulario.append("file", arquivo);
    } else {
      const url = porId("url-input").value.trim();
      if (!url) {
        setStatus("Cole o link do QR Code da nota.");
        return;
      }
      formulario.append("url", url);
    }
    await enviarNota(formulario);
  });
  porId("btn-camera").addEventListener("click", abrirCamera);
  porId("btn-stop-camera").addEventListener("click", pararCamera);
}
