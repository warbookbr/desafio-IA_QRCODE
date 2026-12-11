// Estado da tela, puro: a partida do núcleo (dinheiro, cofrinho, saúde,
// energia, bem-estar, semana e casa vêm dela), a tela inicial, o balão aberto,
// o foco, o menu, os lembretes, o rancho, o resumo da semana, o cofrinho, o
// cartão do balanço e o nível de cada alvo melhorável. Cada ação devolve um
// estado novo e congelado; uma ação que não vale no momento devolve o mesmo estado.
import { criarPartida, jogar } from "../../nucleo/regras/partida.js";
import { NIVEIS } from "./encaixes.js";
import { BALOES, LEMBRETES, MELHORIAS, URGENTE } from "./exemplos.js";
import { ALVOS_COM_NIVEL, objetoPorId } from "./objetos.js";
import { nomeDoNivel, precoDoNivel } from "./precos.js";
import { ROTEIRO_DO_ANO_1 } from "./roteiro.js";

export const ROTEIRO = ROTEIRO_DO_ANO_1;
const NIVEL_MAXIMO = NIVEIS.at(-1);
export const SEMANAS_POR_MES = 4;
const NIVEIS_INICIAIS = Object.freeze(Object.fromEntries(ALVOS_COM_NIVEL.map((alvo) => [alvo, 1])));

function congelar(estado) {
  return Object.freeze({
    ...estado,
    medidores: Object.freeze({ ...estado.medidores }),
    niveis: Object.freeze({ ...estado.niveis }),
    lembretes: Object.freeze([...estado.lembretes]),
  });
}

const mudar = (estado, mudancas) => congelar({ ...estado, ...mudancas });

/** O que a tela mostra da partida: medidores, mês, semana, níveis, meta e etapa. */
function daPartida(partida) {
  if (!partida) {
    return { mes: 1, semana: 1, medidores: { dinheiro: 0, reserva: 0, saude: 0, energia: 0, bemEstar: 0 }, niveis: NIVEIS_INICIAIS, meta: null, etapa: null, cartao: false };
  }
  const { mes } = partida;
  return {
    mes: mes.mes,
    semana: mes.semana,
    medidores: { dinheiro: mes.saldoCentavos, reserva: mes.reservaCentavos, saude: mes.saude, energia: mes.energia, bemEstar: mes.bemEstar },
    niveis: { ...NIVEIS_INICIAIS, ...partida.casa },
    meta: partida.roteiroDoMes.meta,
    etapa: partida.etapa,
    cartao: partida.etapa === "balanco",
  };
}

/** Estado da tela. Sem partida, a tela inicial (escolha da dificuldade). */
export function criarEstadoInicial(partida = null) {
  return congelar({
    partida,
    ...daPartida(partida),
    balao: null,
    foco: null,
    menu: false,
    listaLembretes: false,
    lembretes: partida ? LEMBRETES : [],
    urgente: null,
    rancho: false,
    resumo: false,
    cofrinho: false,
    aviso: null,
    erro: null,
  });
}

/** A tela inicial está aberta: ainda não há partida. */
export const naTelaInicial = (estado) => estado.partida === null;

/** O jogo está pausado: tela inicial, evento urgente, rancho, resumo ou cartão do balanço por cima. */
export const pausado = (estado) => naTelaInicial(estado) || estado.urgente !== null || estado.cartao || estado.rancho || estado.resumo;

/** Começa a partida na dificuldade dada (só a normal é jogável). */
export function comecarPartida(estado, { semente, dificuldade = "normal" }) {
  if (!naTelaInicial(estado)) return estado;
  const r = criarPartida({ semente, dificuldade }, ROTEIRO);
  if (!r.ok) return mudar(estado, { erro: r.erros[0] });
  return criarEstadoInicial(r.partida);
}

/**
 * Joga uma ação na partida (o registro do núcleo). Aceita: o estado ganha os
 * números novos; avançar abre o resumo da semana (ou o cartão do balanço).
 * Recusada: o mesmo estado, com o erro em `erro`.
 */
export function jogarAcao(estado, acao) {
  if (naTelaInicial(estado) || estado.urgente) return estado;
  const r = jogar(estado.partida, acao);
  if (!r.ok) return mudar(estado, { erro: r.erros[0] });
  const partida = r.partida;
  const mudancas = { partida, ...daPartida(partida), erro: null };
  if (acao.tipo === "avancar") Object.assign(mudancas, { balao: null, menu: false, listaLembretes: false, cofrinho: false, aviso: null, resumo: partida.resumo !== null && partida.etapa === "semana" });
  if (partida.etapa !== "rancho") mudancas.rancho = false;
  // A resposta à oferta vira um aviso rápido, fora do cartão do rancho.
  if (acao.tipo === "oferta") mudancas.aviso = acao.levar ? estado.partida.roteiroDoMes.oferta.retorno : "Você deixou a oferta.";
  if (acao.tipo === "comecarMes") Object.assign(mudancas, { aviso: `Começou o mês ${partida.mes.mes}.` });
  return mudar(estado, mudancas);
}

export function abrirBalao(estado, objetoId, alvo = null) {
  const objeto = objetoPorId(objetoId);
  if (pausado(estado) || !objeto) return estado;
  const alvoValido = alvo && objeto.alvos.includes(alvo) ? alvo : objeto.foco;
  return mudar(estado, { balao: Object.freeze({ objeto: objetoId, alvo: alvoValido }), foco: objetoId, menu: false, listaLembretes: false, cofrinho: false });
}

export const fecharBalao = (estado) => (estado.balao ? mudar(estado, { balao: null, foco: null }) : estado);

export function focar(estado, objetoId) {
  if (pausado(estado) || estado.foco === objetoId) return estado;
  return mudar(estado, { foco: objetoId });
}

export function alternarMenu(estado) {
  if (estado.urgente || estado.cartao || estado.rancho || estado.resumo) return estado;
  return mudar(estado, { menu: !estado.menu, balao: null, listaLembretes: false, cofrinho: false });
}

export function alternarLembretes(estado) {
  if (pausado(estado)) return estado;
  return mudar(estado, { listaLembretes: !estado.listaLembretes, balao: null, menu: false, cofrinho: false });
}

/** Abre ou fecha o painel do cofrinho (guardar e tirar). */
export function alternarCofrinho(estado) {
  if (pausado(estado)) return estado;
  return mudar(estado, { cofrinho: !estado.cofrinho, balao: null, menu: false, listaLembretes: false });
}

/** Fecha o que estiver aberto e puder ser fechado (Esc). O urgente, o balanço e a tela inicial não fecham. */
export function fecharTudo(estado) {
  if (estado.urgente || estado.cartao || naTelaInicial(estado)) return estado;
  if (estado.resumo) return fecharResumo(estado);
  if (estado.rancho) return mudar(estado, { rancho: false });
  if (!estado.balao && !estado.menu && !estado.listaLembretes && !estado.cofrinho) return estado;
  return mudar(estado, { balao: null, foco: estado.balao ? null : estado.foco, menu: false, listaLembretes: false, cofrinho: false });
}

/** Abre as compras do mês (o rancho no Mercadão), enquanto não estão feitas. */
export function abrirRancho(estado) {
  if (pausado(estado) || estado.etapa !== "rancho") return estado;
  return mudar(estado, { rancho: true, balao: null, foco: null, menu: false, listaLembretes: false, cofrinho: false });
}

/** Avançar semana: com o rancho por fazer, abre o rancho; senão avança (na semana 4, o balanço). */
export function avancarSemana(estado) {
  if (pausado(estado)) return estado;
  if (estado.etapa === "rancho") return abrirRancho(estado);
  return jogarAcao(estado, { tipo: "avancar" });
}

export const fecharResumo = (estado) => (estado.resumo ? mudar(estado, { resumo: false }) : estado);

export function escolherUrgente(estado, indice) {
  const escolha = URGENTE.escolhas[indice];
  if (!estado.urgente || !escolha) return estado;
  return mudar(estado, { urgente: null, aviso: `Escolhido: ${escolha.texto}.` });
}

/** Fecha o cartão do balanço: começa o mês seguinte. */
export function fecharCartao(estado) {
  if (!estado.cartao) return estado;
  return jogarAcao(estado, { tipo: "comecarMes" });
}

/** Nível de um objeto melhorável num alvo (ou no alvo de foco). */
export function nivelDe(estado, objetoId, alvo = null) {
  const objeto = objetoPorId(objetoId);
  return estado.niveis[alvo && objeto.alvos.includes(alvo) ? alvo : objeto.foco] ?? 1;
}

/** Dinheiro que dá para usar numa melhoria: o saldo (se positivo) mais o cofrinho. */
const disponivel = (estado) => Math.max(0, estado.medidores.dinheiro) + estado.medidores.reserva;

/**
 * O que o balão oferece num objeto melhorável (decisão 004, seção H): o nível
 * atual e o nome, "Melhorar este" (o alvo tocado ao nível seguinte) e, num
 * grupo com duas ou mais peças atrasadas, "Melhorar o conjunto" (as peças no
 * menor nível vão ao seguinte, e cobra só delas). Os preços vêm de bens.json;
 * `falta` é o que passa do dinheiro mais o cofrinho. Sem melhoria: null.
 */
export function ofertaDeMelhoria(estado, objetoId, alvo = null) {
  const objeto = objetoPorId(objetoId);
  const melhoria = MELHORIAS[objetoId];
  if (!objeto?.melhoravel || !melhoria) return null;
  const alvoEste = alvo && objeto.alvos.includes(alvo) ? alvo : objeto.foco;
  const nivel = estado.niveis[alvoEste];
  const preco = (n) => precoDoNivel(objetoId, n) ?? melhoria.precos[n];
  const este = nivel < NIVEL_MAXIMO ? { alvos: [alvoEste], nivel: nivel + 1, preco: preco(nivel + 1) } : null;
  let conjunto = null;
  if (objeto.grupo) {
    const menor = Math.min(...objeto.alvos.map((a) => estado.niveis[a]));
    const alvos = objeto.alvos.filter((a) => estado.niveis[a] === menor);
    if (menor < NIVEL_MAXIMO && alvos.length >= 2) conjunto = { alvos, nivel: menor + 1, preco: alvos.length * preco(menor + 1) };
  }
  const comFalta = (opcao) => opcao && Object.freeze({ ...opcao, alvos: Object.freeze(opcao.alvos), falta: Math.max(0, opcao.preco - disponivel(estado)) });
  const nomes = [1, 2, 3].map((n) => nomeDoNivel(objetoId, n) ?? melhoria.niveis[n - 1]);
  return Object.freeze({
    nivel,
    nomeNivel: nomes[nivel - 1],
    texto: melhoria.textos[nivel - 1],
    proximoNome: este ? nomes[nivel] : null,
    este: comFalta(este),
    conjunto: comFalta(conjunto),
    nomes: Object.freeze(nomes),
  });
}

function aplicarMelhoria(estado, opcao, nome) {
  if (!opcao || opcao.falta > 0 || pausado(estado)) return estado;
  const depois = jogarAcao(estado, { tipo: "melhorar", nome, alvos: [...opcao.alvos], nivel: opcao.nivel, precoCentavos: opcao.preco });
  return depois.erro ? depois : mudar(depois, { aviso: `${nome}: nível ${opcao.nivel}.` });
}

export function melhorarEste(estado, objetoId, alvo = null) {
  return aplicarMelhoria(estado, ofertaDeMelhoria(estado, objetoId, alvo)?.este, objetoPorId(objetoId)?.nome);
}

export function melhorarConjunto(estado, objetoId) {
  return aplicarMelhoria(estado, ofertaDeMelhoria(estado, objetoId)?.conjunto, objetoPorId(objetoId)?.nome);
}

/** Uma escolha dos balões sem nível: "Ir ao Mercadão" no portão abre o rancho; as outras fecham com um aviso curto. */
export function escolherNoBalao(estado, objetoId, indice) {
  const balao = BALOES[objetoId];
  const escolha = balao?.escolhas[indice];
  if (!escolha || pausado(estado)) return estado;
  if (escolha === "Ir ao Mercadão") return estado.etapa === "rancho" ? abrirRancho(mudar(estado, { balao: null })) : mudar(estado, { balao: null, aviso: "As compras do mês já estão feitas." });
  const aviso = escolha === "Fechar" ? null : `${escolha}: entra de verdade numa próxima etapa.`;
  return mudar(estado, { balao: null, aviso });
}

export const limparAviso = (estado) => (estado.aviso ? mudar(estado, { aviso: null }) : estado);
/** Recomeçar: volta para a tela inicial, sem partida. */
export const recomecar = () => criarEstadoInicial(null);

/** Nome do objeto para a lista acessível (3D e planta): com o nível, nos melhoráveis ("Cerca, nível 2 de 3"). */
export function rotuloDoObjeto(estado, id) {
  const objeto = objetoPorId(id);
  const oferta = ofertaDeMelhoria(estado, id);
  return oferta ? `${objeto.nome}, nível ${oferta.nivel} de 3` : objeto.nome;
}
