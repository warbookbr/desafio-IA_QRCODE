// Dados de exemplo: com o banco vazio, o painel oferece ver notas de exemplo, que ficam
// num banco separado no servidor. Uma faixa no topo avisa e tem o botão para voltar.
import { irPara } from "./navegacao.js";
import { api, definirModoExemplo, estado, mensagemDeErro, mostrar, porId } from "./util.js";

let aoMudarModo = async () => {};

function atualizarFaixa() {
  mostrar(porId("faixa-exemplo"), estado.exemplo);
  document.body.classList.toggle("modo-exemplo", estado.exemplo);
}

// Recria o banco de exemplo no servidor (as datas acompanham o dia de hoje).
async function prepararExemplos() {
  const resposta = await api("/api/exemplos", { method: "POST" });
  if (!resposta.ok) throw new Error(mensagemDeErro(resposta.dados, "Não foi possível preparar os exemplos."));
}

async function entrar() {
  const botao = porId("btn-exemplos");
  botao.disabled = true;
  porId("oferta-status").textContent = "Preparando os dados de exemplo...";
  try {
    await prepararExemplos();
    definirModoExemplo(true);
    atualizarFaixa();
    porId("oferta-status").textContent = "";
    await aoMudarModo();
    irPara("resumo");
  } catch (erro) {
    porId("oferta-status").textContent = erro.message;
  } finally {
    botao.disabled = false;
  }
}

async function sair(destino = "resumo") {
  definirModoExemplo(false);
  atualizarFaixa();
  await aoMudarModo();
  irPara(destino);
}

// Na abertura: se a aba estava no modo de exemplo, prepara o banco de novo.
export async function iniciarExemplos() {
  if (estado.exemplo) {
    try {
      await prepararExemplos();
    } catch {
      definirModoExemplo(false);
    }
  }
  atualizarFaixa();
}

export function ligarExemplos(depoisDeMudar) {
  aoMudarModo = depoisDeMudar;
  porId("btn-exemplos").addEventListener("click", entrar);
  porId("btn-sair-exemplo").addEventListener("click", () => sair());
  // Na área Notas: sai dos exemplos e fica na leitura, com os campos da nota real.
  porId("btn-ler-minha-nota").addEventListener("click", () => sair("notas"));
}
