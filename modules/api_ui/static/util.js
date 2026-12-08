// Utilidades do painel: formatação, criação de elementos só com texto e chamadas à API.
// Nada vindo da API vira HTML: todo texto entra por textContent.

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const NUMERO = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
const CHAVE_EXEMPLO = "nfce-dados-exemplo";

export const estado = {
  // Modo de exemplo vale só nesta aba (sessionStorage): fechar a aba volta aos dados reais.
  exemplo: sessionStorage.getItem(CHAVE_EXEMPLO) === "1",
  mes: null,
  // Perfil digitado em "Simular sem salvar"; só muda o resultado da área do perfil.
  simulacao: null,
};

export function definirModoExemplo(ativo) {
  estado.exemplo = ativo;
  estado.mes = null;
  estado.simulacao = null;
  if (ativo) sessionStorage.setItem(CHAVE_EXEMPLO, "1");
  else sessionStorage.removeItem(CHAVE_EXEMPLO);
}

// Nome de cada faixa dos ultraprocessados, no selo ao lado do percentual.
export const FAIXAS = { bom: "Faixa boa", atencao: "Faixa de atenção", alto: "Faixa alta" };

export const reais = (valor) => BRL.format(valor || 0);
export const pct = (valor) => `${NUMERO.format(valor || 0)}%`;
export const numero = (valor) => NUMERO.format(valor || 0);

const QUANTIDADE = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });
// "3,652 kg", "2 un": vírgula decimal e unidade em minúsculas.
export const quantidade = (valor, unidade) =>
  `${QUANTIDADE.format(valor || 0)} ${(unidade || "").toLowerCase()}`.trim();

export function nomeMes(mes) {
  const [ano, numeroMes] = mes.split("-");
  return `${MESES[Number(numeroMes) - 1]} de ${ano}`;
}

export function nomeDoMes(mes) {
  return MESES[Number(mes.split("-")[1]) - 1];
}

export function capitalizar(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Rótulo curto do gráfico: "Dez", ou "Dez/25" quando a série passa de um ano.
export function mesCurto(mes, comAno = false) {
  const [ano, numeroMes] = mes.split("-");
  const curto = capitalizar(MESES[Number(numeroMes) - 1].slice(0, 3));
  return comAno ? `${curto}/${ano.slice(2)}` : curto;
}

// "2026-12-06T10:00:00" -> "06/12/2026".
export function dataCurta(texto) {
  const [ano, mes, dia] = (texto || "").slice(0, 10).split("-");
  return dia ? `${dia}/${mes}/${ano}` : "";
}

export function porId(id) {
  return document.getElementById(id);
}

export function mostrar(elemento, visivel) {
  elemento.classList.toggle("hidden", !visivel);
}

// Cria um elemento com classe e texto opcionais e os filhos dados.
export function el(tag, { classe, texto } = {}, filhos = []) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined && texto !== null) elemento.textContent = String(texto);
  for (const filho of filhos) if (filho) elemento.appendChild(filho);
  return elemento;
}

export function setStatus(mensagem) {
  porId("status-msg").textContent = mensagem;
}

// Chama a API; no modo de exemplo, avisa o servidor para usar o banco de exemplo.
export async function api(caminho, opcoes = {}) {
  const headers = { ...(opcoes.headers || {}) };
  if (estado.exemplo) headers["X-Dados-Exemplo"] = "1";
  if (opcoes.json !== undefined) headers["Content-Type"] = "application/json";
  const resposta = await fetch(caminho, {
    method: opcoes.method || "GET",
    headers,
    body: opcoes.json !== undefined ? JSON.stringify(opcoes.json) : opcoes.body,
  });
  let dados = null;
  try {
    dados = await resposta.json();
  } catch {
    dados = null;
  }
  return { ok: resposta.ok, status: resposta.status, dados };
}

// Mensagem de erro legível a partir do `detail` do FastAPI.
export function mensagemDeErro(dados, padrao) {
  const detalhe = dados && dados.detail;
  if (typeof detalhe === "string") return detalhe;
  return padrao;
}
