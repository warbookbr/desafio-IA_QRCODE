// Estado da tela do mês em regras puras (núcleo 5): o calendário, as opções de
// minijogo, as da casa e as linhas do balanço, já com os textos para o
// jogador. Sem DOM: a interface (interface/) só desenha o que sai daqui.
import { emReais } from "./balanco.js";
import { custoDoParcelamento } from "./casa.js";
import { jurosDoCartao, partidasQueCabem, percentual, rendimentoDaReserva } from "./consequencias.js";
import { cestaMinimaCentavos } from "./equilibrio_da_saude.js";
import { sementeDoMes } from "./mes.js";
import { faixaDaSaude } from "./saude.js";
import { CATALOGO_DA_CASA } from "./valores_da_casa.js";
import { VALORES_DAS_CONSEQUENCIAS } from "./valores_das_consequencias.js";

/** Energia de uma partida de recuperação; as compras não gastam energia. */
export const CUSTO_DA_PARTIDA = VALORES_DAS_CONSEQUENCIAS.custoEnergiaPartida.valor;
const { jurosCartao, jurosParcelado, rendimentoReserva } = VALORES_DAS_CONSEQUENCIAS;

export const custoDeEnergia = (tipo) => (tipo === "compras" ? 0 : CUSTO_DA_PARTIDA);

export const MENSAGEM_SEM_MINIJOGOS =
  "Ainda não há minijogos neste jogo: eles chegam nas próximas versões. Enquanto isso, dá para cuidar da casa e da reserva e fechar o mês (sem compras, a família come pouco e a saúde cai).";

/** Dicas provisórias do próprio núcleo, até o conteúdo educativo novo (PR #16). */
export const DICAS_PROVISORIAS = Object.freeze({
  casa: Object.freeze({
    texto: "Faça de alimentos in natura ou minimamente processados a base da alimentação, e cozinhe em casa sempre que der.",
    fonte: "Guia Alimentar para a População Brasileira (Ministério da Saúde, 2014)",
  }),
  balanco: Object.freeze({
    texto: "Uma reserva de emergência paga o imprevisto sem juros: guardar um pouco todo mês evita o rotativo do cartão.",
    fonte: "Caderno de Educação Financeira: Gestão de Finanças Pessoais (Banco Central do Brasil)",
  }),
});

/** As compras do mês já foram feitas: há um resultado que não é de recuperação. */
export const comprasFeitas = (mes) => mes.resultados.some((r) => !r.recuperacao);

const nomeDo = (minijogos, id) => minijogos.find((m) => m.id === id)?.nome ?? id;

/** Calendário: um dia de compras e um dia por partida de recuperação (jogada ou que ainda cabe). */
export function calendarioDoMes(mes, minijogos) {
  const compras = mes.resultados.find((r) => !r.recuperacao);
  const jogadas = mes.resultados.filter((r) => r.recuperacao);
  const restantes = partidasQueCabem(mes.energia, CUSTO_DA_PARTIDA);
  const texto = (r) => `${nomeDo(minijogos, r.minijogo)}: ${r.resumo}`;
  const dias = [
    { tipo: "compras", rotulo: "Compras do mês", feito: Boolean(compras), texto: compras ? texto(compras) : "Ainda não foi às compras." },
    ...jogadas.map((r, i) => ({ tipo: "recuperacao", rotulo: `Partida ${i + 1}`, feito: true, texto: texto(r) })),
    ...Array.from({ length: restantes }, (_, i) => ({
      tipo: "recuperacao",
      rotulo: `Partida ${jogadas.length + i + 1}`,
      feito: false,
      texto: `Livre: custa ${CUSTO_DA_PARTIDA} de energia.`,
    })),
  ];
  return { dias, energia: mes.energia, partidasRestantes: restantes };
}

/** Minijogos para escolher, com o custo de energia e o motivo quando não dá para jogar. */
export function opcoesDeMinijogo(mes, minijogos) {
  if (minijogos.length === 0) return { vazio: true, mensagem: MENSAGEM_SEM_MINIJOGOS, opcoes: [] };
  const opcoes = minijogos.map((m) => {
    const custoEnergia = custoDeEnergia(m.tipo);
    let motivo = null;
    if (m.tipo === "compras" && comprasFeitas(mes)) motivo = "As compras do mês já foram feitas.";
    else if (custoEnergia > mes.energia) motivo = `Sem energia: a partida custa ${custoEnergia} e resta ${mes.energia}.`;
    const descricao =
      m.tipo === "compras"
        ? "Compras do mês, sem custo de energia."
        : `Recuperação: custa ${custoEnergia} de energia e só devolve a saúde que o mês tirou.`;
    return { id: m.id, nome: m.nome, tipo: m.tipo, custoEnergia, disponivel: motivo === null, motivo, descricao };
  });
  return { vazio: false, mensagem: null, opcoes };
}

function textoAVista(mes, sobra) {
  const base = `Depois da compra sobram ${emReais(sobra)} para a comida e o resto do mês`;
  const minima = cestaMinimaCentavos();
  if (!comprasFeitas(mes) && sobra < minima) return `${base}: menos que os ${emReais(minima)} da cesta mínima, e a saúde cai.`;
  return `${base}.`;
}

function efeitoDaVantagem({ tipo, valor }) {
  if (tipo === "economia") return `${emReais(valor)} a menos de gasto por mês`;
  return `+${valor} de ${tipo === "saude" ? "saúde" : "energia"} por mês`;
}

/** As melhorias do catálogo: à vista (com a sobra para a comida) e parcelada (com o custo do cartão). */
export function opcoesDaCasa(mes) {
  return CATALOGO_DA_CASA.map((m) => {
    const comprada = mes.melhorias.includes(m.id);
    const sobra = mes.saldoCentavos - m.precoCentavos;
    const custo = custoDoParcelamento(m.precoCentavos);
    let motivo = null;
    if (comprada) motivo = "Já está na casa.";
    else if (sobra < 0) motivo = `O saldo (${emReais(mes.saldoCentavos)}) não cobre o preço. Para usar a reserva, retire dela antes.`;
    return {
      id: m.id,
      nome: m.nome,
      precoCentavos: m.precoCentavos,
      vantagem: `${m.vantagem.descricao}: ${efeitoDaVantagem(m.vantagem)}`,
      comprada,
      aVista: { possivel: motivo === null, motivo, sobraDepoisCentavos: sobra, texto: motivo ?? textoAVista(mes, sobra) },
      parcelado: {
        possivel: !comprada,
        parcelaCentavos: custo.parcelaCentavos,
        jurosCentavos: custo.jurosCentavos,
        totalCentavos: custo.totalCentavos,
        texto: `${custo.parcelas} parcelas de ${emReais(custo.parcelaCentavos)} a partir do mês que vem, a ${percentual(jurosParcelado.pontosBase)} ao mês: ${emReais(custo.jurosCentavos)} de juros, ${emReais(custo.totalCentavos)} no total.`,
      },
    };
  });
}

const ROTULOS = { renda: "Renda", conta: "Contas fixas", casa: "Economia da casa", cartao: "Cartão", minijogo: "Compras e minijogos", melhoria: "Melhorias à vista", reserva: "Reserva (guardado e retirado)", imprevisto: "Imprevistos" };
const linha = (rotulo, valor) => ({ rotulo, valor });

function grupoDinheiro(b) {
  const somas = new Map();
  for (const l of b.lancamentos) somas.set(l.tipo, (somas.get(l.tipo) ?? 0) + l.valorCentavos);
  return {
    titulo: "Dinheiro",
    linhas: [
      linha("Saldo do mês anterior", emReais(b.saldoInicialCentavos)),
      ...[...somas].filter(([, v]) => v !== 0).map(([tipo, v]) => linha(ROTULOS[tipo] ?? tipo, emReais(v))),
      linha("Saldo no fim do mês", emReais(b.saldoFinalCentavos)),
    ],
  };
}

function grupoCartao(b) {
  const linhas = [];
  if (b.foiParaOCartaoCentavos > 0) {
    linhas.push(linha(`${emReais(b.foiParaOCartaoCentavos)} foram para o cartão`, `No mês que vem, o rotativo cobra ${percentual(jurosCartao.pontosBase)} de juros: ${emReais(jurosDoCartao(b.foiParaOCartaoCentavos))}.`));
  }
  if (b.parceladoCentavos > 0) linhas.push(linha("Parcelamento da fatura", `${emReais(b.parceladoCentavos)} a pagar, em parcelas de ${emReais(b.parcelaCentavos)}.`));
  if (b.parceladoDaCasaCentavos > 0) linhas.push(linha("Parcelas da casa", `${emReais(b.parceladoDaCasaCentavos)} a pagar em ${b.parcelamentosDaCasa.length} plano(s).`));
  if (linhas.length === 0) linhas.push(linha("Sem dívida", "O cartão está em dia: nada de juros no mês que vem."));
  return { titulo: "Cartão", linhas };
}

function grupoReserva(b) {
  const linhas = [linha("Na reserva", emReais(b.reservaFinalCentavos))];
  if (b.rendimentoReservaCentavos > 0) linhas.push(linha("Rendeu no mês", emReais(b.rendimentoReservaCentavos)));
  if (b.reservaCobriuCentavos > 0) linhas.push(linha("Cobriu o vermelho", emReais(b.reservaCobriuCentavos)));
  if (b.reservaFinalCentavos > 0) {
    linhas.push(linha("No mês que vem", `Rende ${percentual(rendimentoReserva.pontosBase)}: ${emReais(rendimentoDaReserva(b.reservaFinalCentavos))}.`));
  }
  return { titulo: "Reserva de emergência", linhas };
}

function grupoSaude(b) {
  const { cestaDoMes: c } = b;
  const cesta =
    c.saudePedida < 0
      ? `${emReais(c.compradaCentavos)}, abaixo dos ${emReais(c.minimaCentavos)} da cesta mínima: saúde ${c.saude}.`
      : `${emReais(c.compradaCentavos)}: chegou à cesta mínima (${emReais(c.minimaCentavos)}).`;
  const linhas = [linha("Saúde", `${b.saudeInicial} no começo, ${b.saudeFinal} no fim (${b.faixaSaude}).`), linha("Cesta comprada", cesta)];
  if (b.saudeCortadaPelaRecuperacao > 0) {
    linhas.push(linha("Recuperação", `As partidas só devolvem o que o mês tirou: ${b.saudeCortadaPelaRecuperacao} ponto(s) não entraram.`));
  }
  if (b.saudeCortadaPeloTeto !== 0) linhas.push(linha("Teto do mês", `A saúde muda no máximo 20 pontos por mês: ${Math.abs(b.saudeCortadaPeloTeto)} ponto(s) cortados.`));
  if (b.vantagensDaCasa.saude > 0) linhas.push(linha("Casa", `+${b.vantagensDaCasa.saude} de saúde pelas melhorias.`));
  return { titulo: "Saúde", linhas };
}

function grupoEnergia(b) {
  const partidas = partidasQueCabem(b.energiaDoProximoMes, CUSTO_DA_PARTIDA);
  return {
    titulo: "Energia do mês que vem",
    linhas: [linha(`Energia ${b.energiaDoProximoMes}`, `Saúde ${b.faixaSaude}: ${partidas} partidas de recuperação no mês que vem.`)],
  };
}

/** O balanço em grupos de linhas `{ rotulo, valor }`, com a situação do mês. */
export function linhasDoBalanco(balanco) {
  return {
    titulo: `Balanço do mês ${balanco.mes}`,
    situacao: balanco.mensagemSituacao,
    grupos: [grupoDinheiro(balanco), grupoCartao(balanco), grupoReserva(balanco), grupoSaude(balanco), grupoEnergia(balanco)],
  };
}

/** O mês em pares [rótulo, valor] para o painel da casa: saldo, saúde, energia, reserva e dívida do cartão. */
export function resumoDoMes(mes) {
  const divida = mes.parceladoCentavos + mes.parcelamentosDaCasa.reduce((soma, p) => soma + p.saldoCentavos, 0);
  const partidas = partidasQueCabem(mes.energia, CUSTO_DA_PARTIDA);
  return [
    ["Saldo", emReais(mes.saldoCentavos)],
    ["Saúde", `${mes.saude} (${faixaDaSaude(mes.saude)})`],
    ["Energia", `${mes.energia} (${partidas} ${partidas === 1 ? "partida" : "partidas"})`],
    ["Reserva", emReais(mes.reservaCentavos)],
    ["Cartão", divida > 0 ? `${emReais(divida)} a pagar` : "Em dia"],
  ];
}

/** Uma frase com saldo, saúde e energia, para a região aria-live. */
export function anuncioDoMes(mes) {
  return `Mês ${mes.mes}: saldo ${emReais(mes.saldoCentavos)}, saúde ${mes.saude} (${faixaDaSaude(mes.saude)}), energia ${mes.energia}.`;
}

/**
 * Valor em reais escrito pelo jogador ("12", "12,5", "1.234,56", "R$ 10") em
 * centavos inteiros, ou null se não for um valor positivo com até 2 casas.
 */
export function reaisParaCentavos(texto) {
  const limpo = String(texto).replace(/R\$/i, "").replace(/\s/g, "");
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(limpo)) return null;
  const [inteiro, fracao = ""] = limpo.replace(/\./g, "").split(",");
  const centavos = Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));
  return Number.isSafeInteger(centavos) && centavos > 0 ? centavos : null;
}

/**
 * Estado do contrato para a próxima partida do mês: o do mês, com uma semente
 * própria da partida (a do mês misturada ao número da partida), para duas
 * partidas no mesmo mês não sortearem igual e a mesma partida repetir.
 */
export function estadoDaPartida(estadoDoMes, numeroDaPartida) {
  return { ...estadoDoMes, semente: sementeDoMes(estadoDoMes.semente, numeroDaPartida) };
}

/**
 * Valor escrito para guardar na reserva ou retirar dela: `{ centavos }` ou
 * `{ erro }`, com a mensagem para o jogador (antes de chamar as regras do mês).
 */
export function valorDaReserva(acao, texto, mes) {
  const centavos = reaisParaCentavos(texto);
  if (centavos === null) return { erro: "Escreva um valor em reais maior que zero, como 100 ou 50,00." };
  if (acao === "guardar" && centavos > mes.saldoCentavos) {
    return { erro: `Não dá para guardar mais que o saldo do mês (${emReais(Math.max(0, mes.saldoCentavos))}).` };
  }
  if (acao === "retirar" && centavos > mes.reservaCentavos) return { erro: `Não dá para retirar mais que a reserva (${emReais(mes.reservaCentavos)}).` };
  return { centavos };
}
