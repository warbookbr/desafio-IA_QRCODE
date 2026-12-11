// Estado da tela, puro: balão aberto, foco, menu, lembretes, evento urgente
// (que pausa o jogo), cartão do balanço, semana, medidores de exemplo e o
// nível de cada alvo melhorável. Cada ação devolve um estado novo e congelado;
// uma ação que não vale no momento devolve o mesmo estado.
import { NIVEIS } from "./encaixes.js";
import { BALOES, INICIO, LEMBRETES, MEDIDORES_INICIAIS, MELHORIAS, SEMANAS_POR_MES, URGENTE } from "./exemplos.js";
import { ALVOS_COM_NIVEL, objetoPorId } from "./objetos.js";

const NIVEL_MAXIMO = NIVEIS.at(-1);

function congelar(estado) {
  return Object.freeze({
    ...estado,
    medidores: Object.freeze({ ...estado.medidores }),
    niveis: Object.freeze({ ...estado.niveis }),
    lembretes: Object.freeze([...estado.lembretes]),
  });
}

const mudar = (estado, mudancas) => congelar({ ...estado, ...mudancas });

export function criarEstadoInicial() {
  return congelar({
    mes: INICIO.mes,
    semana: INICIO.semana,
    primeiroAvanco: true,
    medidores: MEDIDORES_INICIAIS,
    niveis: Object.fromEntries(ALVOS_COM_NIVEL.map((alvo) => [alvo, 1])),
    balao: null,
    foco: null,
    menu: false,
    listaLembretes: false,
    lembretes: LEMBRETES,
    urgente: null,
    cartao: false,
    aviso: null,
  });
}

/** O jogo está pausado: há um evento urgente ou o cartão do balanço por cima. */
export const pausado = (estado) => estado.urgente !== null || estado.cartao;

export function abrirBalao(estado, objetoId, alvo = null) {
  const objeto = objetoPorId(objetoId);
  if (pausado(estado) || !objeto) return estado;
  const alvoValido = alvo && objeto.alvos.includes(alvo) ? alvo : objeto.foco;
  return mudar(estado, { balao: Object.freeze({ objeto: objetoId, alvo: alvoValido }), foco: objetoId, menu: false, listaLembretes: false });
}

export const fecharBalao = (estado) => (estado.balao ? mudar(estado, { balao: null, foco: null }) : estado);

export function focar(estado, objetoId) {
  if (pausado(estado) || estado.foco === objetoId) return estado;
  return mudar(estado, { foco: objetoId });
}

export function alternarMenu(estado) {
  if (pausado(estado)) return estado;
  return mudar(estado, { menu: !estado.menu, balao: null, listaLembretes: false });
}

export function alternarLembretes(estado) {
  if (pausado(estado)) return estado;
  return mudar(estado, { listaLembretes: !estado.listaLembretes, balao: null, menu: false });
}

/** Fecha o que estiver aberto e puder ser fechado (Esc). O urgente não fecha. */
export function fecharTudo(estado) {
  if (estado.urgente) return estado;
  if (estado.cartao) return fecharCartao(estado);
  if (!estado.balao && !estado.menu && !estado.listaLembretes) return estado;
  return mudar(estado, { balao: null, foco: estado.balao ? null : estado.foco, menu: false, listaLembretes: false });
}

function proximaSemana(estado) {
  return estado.semana >= SEMANAS_POR_MES ? { cartao: true } : { semana: estado.semana + 1 };
}

/** Avançar semana: na primeira vez abre o evento urgente; na última semana, o cartão do balanço. */
export function avancarSemana(estado) {
  if (pausado(estado)) return estado;
  const limpo = { balao: null, menu: false, listaLembretes: false, aviso: null };
  if (estado.primeiroAvanco) return mudar(estado, { ...limpo, primeiroAvanco: false, urgente: URGENTE.id });
  return mudar(estado, { ...limpo, ...proximaSemana(estado) });
}

export function escolherUrgente(estado, indice) {
  const escolha = URGENTE.escolhas[indice];
  if (!estado.urgente || !escolha) return estado;
  const m = estado.medidores;
  const medidores = {
    ...m,
    dinheiro: m.dinheiro - escolha.custo,
    bemEstar: Math.max(0, m.bemEstar + (escolha.bemEstar ?? 0)),
    energia: Math.max(0, m.energia + (escolha.energia ?? 0)),
  };
  return mudar(estado, { urgente: null, medidores, aviso: `Escolhido: ${escolha.texto}.`, ...proximaSemana(estado) });
}

export function fecharCartao(estado) {
  if (!estado.cartao) return estado;
  return mudar(estado, { cartao: false, mes: estado.mes + 1, semana: 1, aviso: `Começou o mês ${estado.mes + 1}.` });
}

/** Nível de um objeto melhorável num alvo (ou no alvo de foco). */
export function nivelDe(estado, objetoId, alvo = null) {
  const objeto = objetoPorId(objetoId);
  return estado.niveis[alvo && objeto.alvos.includes(alvo) ? alvo : objeto.foco] ?? 1;
}

/**
 * O que o balão oferece num objeto melhorável: nível atual e nome, o próximo
 * nível e o preço de "Melhorar este" e, nos grupos, de "Melhorar todos" (soma
 * dos alvos abaixo do próximo nível do grupo). Sem melhoria: null.
 */
export function ofertaDeMelhoria(estado, objetoId, alvo = null) {
  const objeto = objetoPorId(objetoId);
  const melhoria = MELHORIAS[objetoId];
  if (!objeto?.melhoravel || !melhoria) return null;
  const alvoEste = alvo && objeto.alvos.includes(alvo) ? alvo : objeto.foco;
  const nivel = estado.niveis[alvoEste];
  const este = nivel < NIVEL_MAXIMO ? { alvos: [alvoEste], nivel: nivel + 1, preco: melhoria.precos[nivel + 1] } : null;
  let todos = null;
  if (objeto.grupo) {
    const menor = Math.min(...objeto.alvos.map((a) => estado.niveis[a]));
    if (menor < NIVEL_MAXIMO) {
      const alvos = objeto.alvos.filter((a) => estado.niveis[a] === menor);
      todos = { alvos, nivel: menor + 1, preco: alvos.length * melhoria.precos[menor + 1] };
    }
  }
  const comFalta = (opcao) => opcao && Object.freeze({ ...opcao, alvos: Object.freeze(opcao.alvos), falta: Math.max(0, opcao.preco - estado.medidores.dinheiro) });
  return Object.freeze({
    nivel,
    nomeNivel: melhoria.niveis[nivel - 1],
    texto: melhoria.textos[nivel - 1],
    proximoNome: este ? melhoria.niveis[nivel] : null,
    este: comFalta(este),
    todos: comFalta(todos),
    nomes: melhoria.niveis,
  });
}

function aplicarMelhoria(estado, opcao, nome) {
  if (!opcao || opcao.falta > 0 || pausado(estado)) return estado;
  const niveis = { ...estado.niveis };
  for (const alvo of opcao.alvos) niveis[alvo] = opcao.nivel;
  const medidores = { ...estado.medidores, dinheiro: estado.medidores.dinheiro - opcao.preco };
  return mudar(estado, { niveis, medidores, aviso: `${nome}: nível ${opcao.nivel}.` });
}

export function melhorarEste(estado, objetoId, alvo = null) {
  return aplicarMelhoria(estado, ofertaDeMelhoria(estado, objetoId, alvo)?.este, objetoPorId(objetoId)?.nome);
}

export function melhorarTodos(estado, objetoId) {
  return aplicarMelhoria(estado, ofertaDeMelhoria(estado, objetoId)?.todos, objetoPorId(objetoId)?.nome);
}

/** Uma escolha de exemplo dos balões sem nível: fecha o balão e mostra um aviso curto. */
export function escolherNoBalao(estado, objetoId, indice) {
  const balao = BALOES[objetoId];
  const escolha = balao?.escolhas[indice];
  if (!escolha || pausado(estado)) return estado;
  const aviso = escolha === "Fechar" ? null : `${escolha}: entra de verdade na próxima etapa.`;
  return mudar(estado, { balao: null, aviso });
}

export const limparAviso = (estado) => (estado.aviso ? mudar(estado, { aviso: null }) : estado);
export const recomecar = () => criarEstadoInicial();

/** Nome do objeto para a lista acessível (3D e planta): com o nível, nos melhoráveis ("Cerca, nível 2 de 3"). */
export function rotuloDoObjeto(estado, id) {
  const objeto = objetoPorId(id);
  const oferta = ofertaDeMelhoria(estado, id);
  return oferta ? `${objeto.nome}, nível ${oferta.nivel} de 3` : objeto.nome;
}
