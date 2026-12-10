// Área Perfil da casa (opcional): renda, quem mora na casa (adultos e crianças ou só o total)
// e meta do mês. "Simular sem salvar" mostra o resultado ao lado sem gravar nada;
// "Salvar perfil" grava no banco local e atualiza o Resumo.
import { renderizarNumerosPerfil } from "./perfil_numeros.js";
import { carregarIndicadores } from "./resumo.js";
import { api, el, estado, mostrar, nomeDoMes, nomeMes, porId } from "./util.js";

const CAMPOS = {
  renda_mensal: { id: "perfil-renda", nome: "Renda mensal" },
  meta_mensal: { id: "perfil-meta", nome: "Meta do mês" },
  pessoas: { id: "perfil-pessoas", nome: "Pessoas" },
  adultos: { id: "perfil-adultos", nome: "Adultos" },
  criancas: { id: "perfil-criancas", nome: "Crianças" },
};

// Últimos indicadores do perfil salvo, para voltar a eles depois de uma simulação.
let ultimaSalva = null;

function detalhado() {
  return porId("modo-detalhado").getAttribute("aria-pressed") === "true";
}

function escolherModo(comDetalhe) {
  porId("modo-detalhado").setAttribute("aria-pressed", String(comDetalhe));
  porId("modo-total").setAttribute("aria-pressed", String(!comDetalhe));
  mostrar(porId("campos-detalhe"), comDetalhe);
  mostrar(porId("campo-pessoas"), !comDetalhe);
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
  const soTotal = perfil.pessoas !== null && perfil.pessoas !== undefined;
  escolherModo(!soTotal);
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

function limparMensagens(status = "") {
  porId("perfil-erros").replaceChildren();
  for (const campo of Object.values(CAMPOS)) porId(campo.id).removeAttribute("aria-invalid");
  porId("perfil-status").textContent = status;
}

function mostrarErros(dados) {
  limparMensagens();
  const lista = porId("perfil-erros");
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

function explicarVazio(resposta) {
  if (!resposta) return "Ainda não há notas. Leia uma nota para ver o resultado do perfil.";
  const ind = resposta.indicadores;
  if (ind.financeiro.total_itens === 0) return `Sem notas em ${nomeMes(ind.mes)} para calcular.`;
  return "Preencha a renda, as pessoas ou a meta e use \"Simular sem salvar\" ou \"Salvar perfil\".";
}

// Resultado à direita do formulário: o do perfil salvo ou o da simulação.
function desenharResultado(resposta, simulada) {
  mostrar(porId("aviso-simulacao"), simulada);
  porId("perfil-resultado-titulo").textContent = resposta
    ? `Com esses dados, em ${nomeDoMes(resposta.indicadores.mes)}`
    : "Com esses dados";
  const caixa = porId("perfil-numeros");
  const semNotas = !resposta || resposta.indicadores.financeiro.total_itens === 0;
  const quantos = semNotas ? 0 : renderizarNumerosPerfil(caixa, resposta.indicadores.financeiro);
  if (semNotas) caixa.replaceChildren();
  const vazio = porId("perfil-vazio");
  vazio.textContent = quantos ? "" : explicarVazio(resposta);
  mostrar(vazio, !quantos);
}

// Chamado pelo Resumo a cada carga dos indicadores do perfil salvo (null sem notas).
export function mostrarResultadoPerfil(resposta) {
  ultimaSalva = resposta;
  if (!estado.simulacao) desenharResultado(resposta, false);
}

async function simular() {
  limparMensagens("Simulando...");
  const perfil = lerPerfil();
  const consulta = estado.mes ? `?mes=${encodeURIComponent(estado.mes)}` : "";
  const resposta = await api(`/api/indicadores/simular${consulta}`, { method: "POST", json: perfil });
  if (!resposta.ok) {
    mostrarErros(resposta.dados);
    return;
  }
  estado.simulacao = perfil;
  limparMensagens();
  desenharResultado(resposta.dados, true);
  porId("aviso-simulacao").scrollIntoView({ block: "nearest" });
}

function encerrarSimulacao() {
  estado.simulacao = null;
  limparMensagens();
  desenharResultado(ultimaSalva, false);
}

async function salvar(evento) {
  evento.preventDefault();
  limparMensagens("Salvando...");
  const resposta = await api("/api/perfil", { method: "PUT", json: lerPerfil() });
  if (!resposta.ok) {
    mostrarErros(resposta.dados);
    return;
  }
  preencher(resposta.dados.perfil);
  estado.simulacao = null;
  porId("perfil-status").textContent = estado.exemplo
    ? "Perfil salvo só nos dados de exemplo."
    : "Perfil salvo neste computador.";
  if (!porId("resumo-painel").classList.contains("hidden")) await carregarIndicadores();
  else desenharResultado(null, false);
}

export async function carregarPerfil() {
  limparMensagens();
  estado.simulacao = null;
  const resposta = await api("/api/perfil");
  if (resposta.ok) preencher(resposta.dados.perfil);
}

export function ligarPerfil() {
  porId("modo-detalhado").addEventListener("click", () => escolherModo(true));
  porId("modo-total").addEventListener("click", () => escolherModo(false));
  porId("btn-simular").addEventListener("click", simular);
  porId("btn-fim-simulacao").addEventListener("click", encerrarSimulacao);
  porId("perfil-form").addEventListener("submit", salvar);
  escolherModo(true);
}
