// Perfil da casa (opcional): renda, pessoas (ou adultos e crianças) e meta do mês.
// "Simular" recalcula o painel sem salvar; "Salvar" grava no banco local.
import { carregarIndicadores } from "./painel.js";
import { api, el, estado, mostrar, porId } from "./util.js";

const CAMPOS = {
  renda_mensal: { id: "perfil-renda", nome: "Renda mensal", decimal: true },
  meta_mensal: { id: "perfil-meta", nome: "Meta do mês", decimal: true },
  pessoas: { id: "perfil-pessoas", nome: "Pessoas na casa" },
  adultos: { id: "perfil-adultos", nome: "Adultos" },
  criancas: { id: "perfil-criancas", nome: "Crianças" },
};

function detalhado() {
  return porId("perfil-detalhar").checked;
}

function atualizarCamposPessoas() {
  mostrar(porId("campo-pessoas"), !detalhado());
  for (const campo of document.querySelectorAll(".campo-detalhe")) mostrar(campo, detalhado());
}

function lerNumero(chave) {
  const texto = porId(CAMPOS[chave].id).value.trim().replace(",", ".");
  if (texto === "") return null;
  const valor = Number(texto);
  return Number.isNaN(valor) ? texto : valor;
}

// Monta o corpo enviado: campos vazios vão como null; pessoas OU adultos e crianças.
function lerPerfil() {
  const perfil = {};
  for (const chave of Object.keys(CAMPOS)) perfil[chave] = lerNumero(chave);
  if (detalhado()) perfil.pessoas = null;
  else {
    perfil.adultos = null;
    perfil.criancas = null;
  }
  return perfil;
}

function preencher(perfil) {
  for (const [chave, campo] of Object.entries(CAMPOS)) {
    const valor = perfil[chave];
    porId(campo.id).value = valor === null || valor === undefined ? "" : String(valor);
  }
  porId("perfil-detalhar").checked = perfil.adultos !== null || perfil.criancas !== null;
  atualizarCamposPessoas();
}

function traduzir(erro) {
  const ctx = erro.ctx || {};
  switch (erro.type) {
    case "greater_than": return ctx.gt === 0 ? "precisa ser maior que zero." : `precisa ser maior que ${ctx.gt}.`;
    case "greater_than_equal": return `precisa ser pelo menos ${ctx.ge}.`;
    case "less_than_equal": return `não pode passar de ${ctx.le}.`;
    case "int_parsing":
    case "int_from_float": return "use um número inteiro.";
    case "float_parsing": return "use um número (por exemplo, 3500,00).";
    default: return String(erro.msg || "valor inválido.").replace(/^Value error, /, "");
  }
}

function mostrarErros(dados) {
  const lista = porId("perfil-erros");
  lista.replaceChildren();
  for (const campo of Object.values(CAMPOS)) porId(campo.id).removeAttribute("aria-invalid");
  const detalhes = Array.isArray(dados && dados.detail) ? dados.detail : [];
  if (!detalhes.length) {
    const texto = dados && typeof dados.detail === "string" ? dados.detail : "Confira os valores digitados.";
    lista.appendChild(el("li", { texto }));
    return;
  }
  for (const erro of detalhes) {
    const chave = (erro.loc || []).slice(-1)[0];
    const campo = CAMPOS[chave];
    if (campo) porId(campo.id).setAttribute("aria-invalid", "true");
    lista.appendChild(el("li", { texto: campo ? `${campo.nome}: ${traduzir(erro)}` : traduzir(erro) }));
  }
}

function limparMensagens(status = "") {
  porId("perfil-erros").replaceChildren();
  for (const campo of Object.values(CAMPOS)) porId(campo.id).removeAttribute("aria-invalid");
  porId("perfil-status").textContent = status;
}

async function simular() {
  limparMensagens("Simulando...");
  const anterior = estado.simulacao;
  estado.simulacao = lerPerfil();
  const resposta = await carregarIndicadores();
  if (!resposta || !resposta.ok) {
    estado.simulacao = anterior;
    porId("perfil-status").textContent = "";
    mostrarErros(resposta && resposta.dados);
    return;
  }
  const semNotas = porId("area-painel").classList.contains("hidden");
  porId("perfil-status").textContent = semNotas
    ? "Simulação feita, mas ainda não há notas para comparar."
    : "Simulação no painel acima: nada foi salvo.";
  if (!semNotas) porId("aviso-simulacao").scrollIntoView({ behavior: "smooth", block: "center" });
}

async function salvar(evento) {
  evento.preventDefault();
  limparMensagens("Salvando...");
  const resposta = await api("/api/perfil", { method: "PUT", json: lerPerfil() });
  if (!resposta.ok) {
    porId("perfil-status").textContent = "";
    mostrarErros(resposta.dados);
    return;
  }
  preencher(resposta.dados.perfil);
  estado.simulacao = null;
  porId("perfil-status").textContent = estado.exemplo
    ? "Perfil salvo só nos dados de exemplo."
    : "Perfil salvo neste computador.";
  if (!porId("area-painel").classList.contains("hidden")) await carregarIndicadores();
}

export async function carregarPerfil() {
  limparMensagens();
  const resposta = await api("/api/perfil");
  if (resposta.ok) preencher(resposta.dados.perfil);
}

export function ligarPerfil() {
  porId("perfil-detalhar").addEventListener("change", atualizarCamposPessoas);
  porId("btn-simular").addEventListener("click", simular);
  porId("perfil-form").addEventListener("submit", salvar);
  atualizarCamposPessoas();
}
