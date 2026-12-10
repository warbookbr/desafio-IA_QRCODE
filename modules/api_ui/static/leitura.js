// Leitura da nota (área Notas): abas "Colar link", "Enviar foto" e "Usar a câmera". Nos dados
// de exemplo, um botão lê uma nota da SEFAZ simulada (sem internet) e grava só no banco de exemplo.
import { montarNotaLida } from "./nota_lida.js";
import { api, estado, mensagemDeErro, mostrar, porId, setStatus } from "./util.js";

const ABAS = ["link", "foto", "camera"];
const SEM_FOTO = "Nenhuma foto escolhida. Use uma foto nítida do QR Code.";

let leitorQr = null;
let aoSalvarNota = async () => {};

function botoesDeEnvio() {
  return [porId("btn-submit"), porId("btn-enviar-foto")];
}

// Chama a rota de leitura e mostra a nota lida; serve para a nota real e para a de exemplo.
async function lerNota(caminho, opcoes) {
  const resposta = await api(caminho, { method: "POST", ...opcoes });
  if (!resposta.ok) {
    setStatus(`Erro: ${mensagemDeErro(resposta.dados, "Falha ao processar a nota.")}`);
    marcarLinkInvalido(!estado.exemplo && abaAtiva() === "link");
    return;
  }
  const nota = resposta.dados.nota;
  porId("diagnostico-titulo").textContent = `Nota lida: ${nota.estabelecimento || "mercado"}`;
  porId("nota-lida").replaceChildren(...montarNotaLida(nota));
  mostrar(porId("diagnostico-card"), true);
  setStatus(resposta.dados.duplicada
    ? "Esta nota já estava registrada (carregada do histórico)."
    : "Nota lida e salva.");
  await aoSalvarNota();
}

async function enviarNota(formulario) {
  const botoes = botoesDeEnvio();
  for (const botao of botoes) botao.disabled = true;
  setStatus("Buscando a nota na SEFAZ e classificando os itens...");
  try {
    await lerNota("/api/scan", { body: formulario });
  } catch (erro) {
    setStatus(`Erro de conexão: ${erro.message}`);
  } finally {
    porId("btn-submit").disabled = false;
    porId("btn-enviar-foto").disabled = porId("file-input").files.length === 0;
  }
}

async function lerNotaDeExemplo() {
  const botao = porId("btn-ler-exemplo");
  botao.disabled = true;
  setStatus("Lendo a página da SEFAZ simulada e classificando os itens...");
  try {
    await lerNota("/api/exemplos/ler-nota", {});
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

// Erro no link: o campo fica marcado para leitores de tela, como no Perfil da casa.
function marcarLinkInvalido(invalido) {
  const campo = porId("url-input");
  if (invalido) campo.setAttribute("aria-invalid", "true");
  else campo.removeAttribute("aria-invalid");
}

function escolherAba(escolhida, focar = false) {
  // A mensagem da forma de leitura anterior não vale para a nova.
  if (escolhida !== abaAtiva()) {
    setStatus("");
    marcarLinkInvalido(false);
  }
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

// No modo de exemplo, a leitura real dá lugar à nota de exemplo (sem internet, banco de exemplo).
export function atualizarLeitura() {
  const exemplo = estado.exemplo;
  porId("scan-campos").disabled = exemplo;
  mostrar(porId("leitura-exemplo"), exemplo);
  mostrar(porId("leitura-exemplo-sair"), exemplo);
  mostrar(porId("leitura-abas"), !exemplo);
  mostrar(porId("scan-form"), !exemplo);
  if (exemplo) pararCamera();
  mostrar(porId("diagnostico-card"), false);
  setStatus("");
}

export function ligarLeitura(depoisDeSalvar) {
  aoSalvarNota = depoisDeSalvar;
  for (const aba of ABAS) porId(`aba-${aba}`).addEventListener("click", () => escolherAba(aba));
  porId("btn-ler-exemplo").addEventListener("click", lerNotaDeExemplo);
  porId("leitura-abas").addEventListener("keydown", teclaNasAbas);
  porId("file-input").addEventListener("change", aoEscolherFoto);
  porId("url-input").addEventListener("input", () => marcarLinkInvalido(false));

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
        marcarLinkInvalido(true);
        return;
      }
      formulario.append("url", url);
    }
    await enviarNota(formulario);
  });
  porId("btn-camera").addEventListener("click", abrirCamera);
  porId("btn-stop-camera").addEventListener("click", pararCamera);
}
