// Área Resumo: título do mês, seletor, texto do resumo, os quatro números e o bloco do
// perfil da casa. Os detalhes (categorias, processamento, gráfico) ficam em resumo_detalhes.js.
import { atualizarBotaoTudo } from "./camadas.js";
import { renderizarPrevias } from "./previas.js";
import { diaDoMes, renderizarDetalhes, renderizarGraficoMensal } from "./resumo_detalhes.js";
import { renderizarNumerosPerfil } from "./perfil_numeros.js";
import {
  api, capitalizar, el, estado, mostrar, nomeDoMes, nomeMes, pct, porId, reais,
} from "./util.js";

const FAIXAS = { bom: "Faixa boa", atencao: "Faixa de atenção", alto: "Faixa alta" };

// Notas de /api/analytics, para contar as notas do mês no subtítulo.
let notasRecentes = [];
let totalNotas = 0;
let aoCarregar = () => {};

function renderizarSeletor(ind) {
  const seletor = porId("seletor-mes");
  const meses = [...ind.meses_disponiveis];
  if (!meses.includes(ind.mes)) meses.push(ind.mes);
  seletor.replaceChildren(...meses.sort().reverse().map((mes) => {
    const opcao = el("option", { texto: capitalizar(nomeMes(mes)) });
    opcao.value = mes;
    opcao.selected = mes === ind.mes;
    return opcao;
  }));
}

// Quantas notas há no mês; null se a lista recente não cobre o mês inteiro.
function notasNoMes(mes) {
  const ultima = notasRecentes[notasRecentes.length - 1];
  const completa = notasRecentes.length >= totalNotas || (ultima && ultima.data_emissao.slice(0, 7) < mes);
  if (!completa) return null;
  return notasRecentes.filter((nota) => (nota.data_emissao || "").startsWith(mes)).length;
}

function renderizarTitulo(ind) {
  const [ano] = ind.mes.split("-");
  porId("resumo-titulo").replaceChildren(
    `Resumo de ${nomeDoMes(ind.mes)}`,
    el("span", { classe: "so-computador", texto: ` de ${ano}` }),
  );
  const partes = [];
  if (ind.mes_em_andamento) partes.push(`Até ${diaDoMes(ind.financeiro)} de ${nomeDoMes(ind.mes)}`);
  const quantas = notasNoMes(ind.mes);
  if (quantas !== null) partes.push(quantas === 1 ? "1 nota" : `${quantas || "nenhuma"} nota${quantas ? "s" : ""}`);
  porId("resumo-subtitulo").textContent = partes.join(" · ");
}

function texto(id, valor) {
  porId(id).textContent = valor;
}

// Marcador neutro (sem vermelho nem verde: gastar mais não é erro), com seta e texto.
function marcadorDaMedia(diferenca, quanto) {
  if (Math.abs(diferenca) < 0.005) return el("span", { classe: "selo selo-neutro", texto: "igual à média" });
  const acima = diferenca > 0;
  return el("span", { classe: "selo selo-neutro" }, [
    el("span", { texto: acima ? "▲" : "▼" }),
    el("span", { texto: `${quanto ? `${quanto} ` : ""}${acima ? "acima" : "abaixo"} da média` }),
  ]);
}

// Legenda do gasto: a média dos meses anteriores e o marcador. Mês em andamento: o mesmo
// período (do dia 1 até hoje) nos dois lados, só descrito; mês fechado: a variação calculada
// pelo servidor. Sem média (sem meses anteriores ou média zero): o motivo, sem marcador.
function detalheDoGasto(ind) {
  const tend = ind.financeiro.tendencia;
  if (!tend) {
    const primeiro = ind.meses_disponiveis.length && ind.meses_disponiveis[0] === ind.mes;
    return [primeiro ? "Primeiro mês com notas" : "Sem notas nos 3 meses anteriores"];
  }
  if (!(tend.media_anterior > 0)) return [`Nada até o dia ${tend.ate_o_dia} nos meses anteriores`];
  if (tend.em_andamento) {
    const media = el("span", { texto: `Média até o dia ${tend.ate_o_dia}: ${reais(tend.media_anterior)}` });
    return [media, marcadorDaMedia(tend.atual - tend.media_anterior)];
  }
  const media = el("span", { texto: `Média dos meses anteriores: ${reais(tend.media_anterior)}` });
  const variacao = tend.variacao_percentual === null
    ? reais(Math.abs(tend.variacao_valor || 0))
    : pct(Math.abs(tend.variacao_percentual));
  return [media, marcadorDaMedia(tend.variacao_valor || 0, variacao)];
}

function renderizarNumeros(ind) {
  const fin = ind.financeiro;
  const nut = ind.nutricional;
  texto("num-gasto", reais(fin.total_itens));
  porId("num-gasto-detalhe").replaceChildren(...detalheDoGasto(ind));

  const { essenciais, dispensaveis } = fin.divisao;
  texto("num-essenciais", pct(essenciais.percentual));
  texto("num-essenciais-detalhe", `Dispensáveis: ${pct(dispensaveis.percentual)} do gasto`);

  const selo = porId("num-faixa");
  const faixa = nut.faixa_ultraprocessados;
  mostrar(selo, Boolean(faixa));
  selo.className = faixa ? `selo selo-${faixa}` : "selo hidden";
  selo.textContent = faixa ? FAIXAS[faixa] : "";
  const temUltra = nut.percentual_ultraprocessados !== null;
  texto("num-ultra", temUltra ? pct(nut.percentual_ultraprocessados) : "Sem dado");
  texto("num-ultra-detalhe", !temUltra
    ? "Sem alimentos identificados"
    : nut.tendencia
      ? `Média dos meses anteriores: ${pct(nut.tendencia.media_anterior)}`
      : "do valor dos alimentos");

  const horti = nut.hortifruti_in_natura;
  texto("num-hortifruti", horti ? pct(horti.percentual) : "Sem dado");
  texto("num-hortifruti-detalhe", horti
    ? `do valor dos alimentos (${reais(horti.valor)})`
    : "Sem alimentos identificados");
}

// Perfil vazio: o convite para preencher. Com perfil: os números dele.
function renderizarPerfil(resposta) {
  const caixa = porId("resumo-perfil-numeros");
  const quantos = resposta.perfil_usado ? renderizarNumerosPerfil(caixa, resposta.indicadores.financeiro) : 0;
  mostrar(porId("resumo-perfil"), quantos > 0);
  mostrar(porId("convite-perfil"), !resposta.perfil_usado);
}

function renderizarIndicadores(resposta) {
  const ind = resposta.indicadores;
  estado.mes = ind.mes;
  renderizarSeletor(ind);
  renderizarTitulo(ind);
  porId("resumo-texto").textContent = resposta.feedback.texto;
  // Quem redigiu o texto: o código do app ou a IA externa (só reescreve, com os mesmos números).
  porId("resumo-origem").textContent = resposta.feedback.origem === "ia_externa"
    ? "Texto reescrito pela IA externa a partir dos números do app."
    : "Texto montado pelo app a partir dos números.";

  const temNotas = ind.financeiro.total_itens > 0;
  mostrar(porId("resumo-numeros"), temNotas);
  for (const id of ["secao-categorias", "secao-nova", "secao-maiores"]) mostrar(porId(id), temNotas);
  mostrar(porId("sem-notas-mes"), !temNotas);
  porId("sem-notas-mes").textContent = `Sem notas em ${nomeMes(ind.mes)}. Escolha outro mês.`;
  if (temNotas) {
    renderizarNumeros(ind);
    renderizarDetalhes(ind);
  }
  renderizarGraficoMensal(ind);
  renderizarPrevias(ind);
  atualizarBotaoTudo();
  renderizarPerfil(resposta);
  aoCarregar(resposta);
}

// Indicadores do mês escolhido; sem escolha, o mês atual ou, sem notas nele, o último com notas.
export async function carregarIndicadores() {
  const buscar = (mes) => api(`/api/indicadores${mes ? `?mes=${encodeURIComponent(mes)}` : ""}`);
  let resposta = await buscar(estado.mes);
  if (!resposta.ok) return resposta;
  const disponiveis = resposta.dados.indicadores.meses_disponiveis;
  if (!estado.mes && disponiveis.length && !disponiveis.includes(resposta.dados.indicadores.mes)) {
    resposta = await buscar(disponiveis[disponiveis.length - 1]);
    if (!resposta.ok) return resposta;
  }
  renderizarIndicadores(resposta.dados);
  return resposta;
}

// Recebe a resposta de /api/analytics. Banco vazio: a oferta de dados de exemplo.
export async function carregarResumo(analytics) {
  notasRecentes = analytics.notas_recentes || [];
  totalNotas = analytics.total_notas || 0;
  const vazio = totalNotas === 0;
  mostrar(porId("oferta-exemplo"), vazio && !estado.exemplo);
  mostrar(porId("resumo-painel"), !vazio);
  if (vazio) aoCarregar(null);
  else await carregarIndicadores();
}

// `depoisDeCarregar(resposta)` recebe os indicadores do perfil salvo (null sem notas).
export function ligarResumo(depoisDeCarregar) {
  aoCarregar = depoisDeCarregar;
  porId("seletor-mes").addEventListener("change", (evento) => {
    estado.mes = evento.target.value;
    carregarIndicadores();
  });
}
