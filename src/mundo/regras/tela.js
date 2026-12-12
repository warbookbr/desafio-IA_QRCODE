// Estado da tela, puro: a partida do núcleo (dinheiro, cofrinho, saúde,
// energia, bem-estar, semana e casa vêm dela), a tela inicial, o balão aberto,
// o foco, o menu, os lembretes, o rancho, o resumo da semana, o cofrinho, o
// cartão do balanço e o nível de cada alvo melhorável. Cada ação devolve um
// estado novo e congelado; uma ação que não vale no momento devolve o mesmo estado.
import { PREFIXO_DA_MELHORIA, criarPartida, jogar, totalDoRancho } from "../../nucleo/regras/partida.js";
import { dinheiro } from "./formato.js";
import { NIVEIS } from "./encaixes.js";
import { BALOES, LEMBRETES, MELHORIAS, URGENTE } from "./exemplos.js";
import { ALVOS_COM_NIVEL, objetoPorId } from "./objetos.js";
import { nomeDoNivel } from "./precos.js";
import { ENTRADA_DO_TERRENO_CENTAVOS, MICRO_ONDAS, ROTEIRO_DO_ANO_1 } from "./roteiro.js";

export const ROTEIRO = ROTEIRO_DO_ANO_1;
const NIVEL_MAXIMO = NIVEIS.at(-1);
export const SEMANAS_POR_MES = 4;
// O micro-ondas começa fora da casa (nível 0): só aparece depois de comprado.
const NIVEIS_INICIAIS = Object.freeze({ ...Object.fromEntries(ALVOS_COM_NIVEL.map((alvo) => [alvo, 1])), [MICRO_ONDAS.alvo]: 0 });

function congelar(estado) {
  return Object.freeze({
    ...estado,
    medidores: Object.freeze({ ...estado.medidores }),
    niveis: Object.freeze({ ...estado.niveis }),
    lembretes: Object.freeze([...estado.lembretes]),
  });
}

/** O cartão do balanço aparece com o mês fechado e o resumo da semana 4 já fechado. */
const mudar = (estado, mudancas) => {
  const novo = { ...estado, ...mudancas };
  return congelar({ ...novo, cartao: Boolean(novo.balanco && !novo.resumo) });
};

/**
 * Meta cumprida por compra (revisão do PR #45, achado 2): a meta com
 * `cumpridaCom: { prefixo, nivel }` (a cerca da frente) fica cumprida quando
 * todas as peças com o prefixo chegam ao nível. As metas de juntar dinheiro, não.
 */
function metaCumprida(meta, niveis) {
  if (!meta?.cumpridaCom) return false;
  const { prefixo, nivel } = meta.cumpridaCom;
  const pecas = Object.keys(niveis).filter((a) => a.startsWith(prefixo));
  return pecas.length > 0 && pecas.every((a) => niveis[a] >= nivel);
}

/** O que a tela mostra da partida: medidores, mês, semana, níveis, meta e etapa. */
function daPartida(partida) {
  if (!partida) {
    return { mes: 1, semana: 1, medidores: { dinheiro: 0, reserva: 0, saude: 0, energia: 0, bemEstar: 0 }, niveis: NIVEIS_INICIAIS, meta: null, metaCumprida: false, etapa: null, balanco: false };
  }
  const { mes } = partida;
  const niveis = { ...NIVEIS_INICIAIS, ...partida.casa };
  const meta = partida.roteiroDoMes.meta;
  return {
    mes: mes.mes,
    semana: mes.semana,
    medidores: { dinheiro: mes.saldoCentavos, reserva: mes.reservaCentavos, saude: mes.saude, energia: mes.energia, bemEstar: mes.bemEstar },
    niveis,
    meta,
    metaCumprida: metaCumprida(meta, niveis),
    etapa: partida.etapa,
    balanco: partida.etapa === "balanco",
  };
}

/** Estado da tela. Sem partida, a tela inicial (escolha da dificuldade). */
export function criarEstadoInicial(partida = null, { avisoDoSave = null } = {}) {
  return mudar({}, {
    avisoDoSave: partida ? null : avisoDoSave,
    confirmarRecomeco: false,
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
export const pausado = (estado) => naTelaInicial(estado) || estado.urgente !== null || estado.cartao || estado.rancho || estado.resumo || estado.confirmarRecomeco;

/** Começa a partida na dificuldade dada (só a normal é jogável). */
export function comecarPartida(estado, { semente, dificuldade = "normal" }) {
  if (!naTelaInicial(estado)) return estado;
  const r = criarPartida({ semente, dificuldade }, ROTEIRO);
  if (!r.ok) return mudar(estado, { erro: erroNovo(estado, r.erros[0]) });
  return criarEstadoInicial(r.partida);
}

/** O erro vira um objeto novo a cada recusa, para a mesma recusa repetida aparecer de novo. */
const erroNovo = (estado, texto) => Object.freeze({ texto, vez: (estado.erro?.vez ?? 0) + 1 });

/** O texto da recusa para quem joga: em reais e com os nomes da tela (cofrinho, não reserva). */
function textoDaRecusa(estado, acao, erroDoNucleo) {
  const { dinheiro: saldo, reserva } = estado.medidores;
  if (estado.etapa === "rancho" && ["guardar", "tirar", "melhorar", "cortarGrama"].includes(acao.tipo)) return "Antes, as compras do mês.";
  if (acao.tipo === "guardar") return `Não dá para guardar ${dinheiro(acao.valorCentavos)}: o dinheiro do mês é ${dinheiro(Math.max(0, saldo))}.`;
  if (acao.tipo === "tirar") return `Não dá para tirar ${dinheiro(acao.valorCentavos)}: o cofrinho tem ${dinheiro(reserva)}.`;
  if (acao.tipo === "melhorar") return "Não deu para fazer essa melhoria agora.";
  const custo = acao.tipo === "cortarGrama" ? estado.partida.roteiro.cortarGrama?.energia : null;
  if (custo > estado.medidores.energia && /^Sem energia/.test(erroDoNucleo)) return `Falta energia para cortar a grama: custa ${custo} e você tem ${estado.medidores.energia}.`;
  return erroDoNucleo;
}

/**
 * Joga uma ação na partida (o registro do núcleo). Aceita: o estado ganha os
 * números novos; avançar abre o resumo da semana (ou o cartão do balanço).
 * Recusada: o mesmo estado, com o erro em `erro`.
 */
export function jogarAcao(estado, acao) {
  if (naTelaInicial(estado) || estado.urgente) return estado;
  const r = jogar(estado.partida, acao);
  if (!r.ok) return mudar(estado, { erro: erroNovo(estado, textoDaRecusa(estado, acao, r.erros[0])) });
  const partida = r.partida;
  const mudancas = { partida, ...daPartida(partida), erro: null };
  // Avançar abre o resumo da semana; na semana 4, ele vem antes do balanço.
  if (acao.tipo === "avancar") Object.assign(mudancas, { balao: null, menu: false, listaLembretes: false, cofrinho: false, aviso: null, resumo: partida.resumo !== null });
  if (partida.etapa !== "rancho") mudancas.rancho = false;
  // A resposta à oferta vira um aviso, fora do cartão do rancho: diz se era boa compra.
  if (acao.tipo === "oferta") {
    const { oferta } = estado.partida.roteiroDoMes;
    mudancas.aviso = acao.levar ? oferta.retorno : oferta.retornoDeixar;
  }
  if (acao.tipo === "comecarMes") Object.assign(mudancas, { aviso: `Começou o mês ${partida.mes.mes}.` });
  if (acao.tipo === "cortarGrama") {
    const energia = partida.mes.energia - estado.partida.mes.energia;
    const bemEstar = partida.mes.bemEstar - estado.partida.mes.bemEstar;
    mudancas.aviso = `Grama cortada: energia ${energia < 0 ? "−" : "+"}${Math.abs(energia)}, bem-estar ${bemEstar < 0 ? "−" : "+"}${Math.abs(bemEstar)}.`;
  }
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
  if (estado.urgente || naTelaInicial(estado)) return estado;
  if (estado.resumo) return fecharResumo(estado);
  if (estado.cartao) return estado;
  if (estado.confirmarRecomeco) return mudar(estado, { confirmarRecomeco: false });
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
  const tabela = ROTEIRO.melhorias[objetoId];
  if (!objeto?.melhoravel || !melhoria || !tabela) return null;
  const alvoEste = alvo && objeto.alvos.includes(alvo) ? alvo : objeto.foco;
  const nivel = estado.niveis[alvoEste];
  const preco = (n) => tabela.precos[n];
  // Num objeto "só conjunto" (as janelas), não há "Melhorar este".
  let este = nivel < NIVEL_MAXIMO && !tabela.soConjunto ? { alvos: [alvoEste], nivel: nivel + 1, preco: preco(nivel + 1) } : null;
  let conjunto = null;
  if (objeto.grupo) {
    const menor = Math.min(...objeto.alvos.map((a) => estado.niveis[a]));
    const alvos = objeto.alvos.filter((a) => estado.niveis[a] === menor);
    if (menor < NIVEL_MAXIMO && (alvos.length >= 2 || tabela.soConjunto)) conjunto = { alvos, nivel: menor + 1, preco: alvos.length * preco(menor + 1) };
  }
  // Num objeto com trecho (a frente da cerca), o trecho entra no lugar de "Melhorar este" (decisão 004, seção H).
  let trecho = null;
  if (objeto.trecho) {
    este = null;
    const doTrecho = objeto.alvos.filter((a) => a.startsWith(objeto.trecho.prefixo));
    const menor = Math.min(...doTrecho.map((a) => estado.niveis[a]));
    if (menor < NIVEL_MAXIMO) trecho = { nome: objeto.trecho.nome, alvos: doTrecho.filter((a) => estado.niveis[a] === menor), nivel: menor + 1 };
    if (trecho) trecho.preco = trecho.alvos.length * preco(trecho.nivel);
  }
  const comFalta = (opcao) => opcao && Object.freeze({ ...opcao, alvos: Object.freeze(opcao.alvos), falta: Math.max(0, opcao.preco - disponivel(estado)) });
  const nomes = [1, 2, 3].map((n) => nomeDoNivel(objetoId, n));
  const primeira = este ?? trecho ?? conjunto;
  return Object.freeze({
    nivel,
    nomeNivel: nomes[nivel - 1],
    texto: melhoria.textos[nivel - 1],
    proximoNome: primeira ? nomes[primeira.nivel - 1] : null,
    este: comFalta(este),
    trecho: comFalta(trecho),
    conjunto: comFalta(conjunto),
    nomes: Object.freeze(nomes),
  });
}

function aplicarMelhoria(estado, objetoId, opcao) {
  if (!opcao || opcao.falta > 0 || pausado(estado)) return estado;
  const depois = jogarAcao(estado, { tipo: "melhorar", objeto: objetoId, alvos: [...opcao.alvos], nivel: opcao.nivel });
  const parte = opcao.nome ? ` ${opcao.nome} no` : "";
  return depois.erro ? depois : mudar(depois, { aviso: `${objetoPorId(objetoId).nome}:${parte} nível ${opcao.nivel}.` });
}

/** Melhora o trecho do objeto (a frente da cerca): os módulos dele no menor nível vão ao seguinte. */
export function melhorarTrecho(estado, objetoId) {
  return aplicarMelhoria(estado, objetoId, ofertaDeMelhoria(estado, objetoId)?.trecho);
}

/** A compra do micro-ondas no balão do fogão (mundo 2a.3): `{ preco, falta }`, ou null se a casa já tem. */
export function ofertaDoMicroOndas(estado) {
  const tabela = ROTEIRO.melhorias[MICRO_ONDAS.objeto];
  if ((estado.niveis[MICRO_ONDAS.alvo] ?? 0) >= tabela.nivelMaximo) return null;
  const preco = tabela.precos[1];
  return Object.freeze({ preco, falta: Math.max(0, preco - disponivel(estado)) });
}

/** Compra o micro-ondas (nível 0 para 1) pela partida. */
export function comprarMicroOndas(estado) {
  if (!ofertaDoMicroOndas(estado) || pausado(estado)) return estado;
  const depois = jogarAcao(estado, { tipo: "melhorar", objeto: MICRO_ONDAS.objeto, alvos: [MICRO_ONDAS.alvo], nivel: 1 });
  // O balão fecha para o micro-ondas novo aparecer na bancada.
  return depois.erro ? depois : mudar(depois, { balao: null, aviso: "Micro-ondas comprado: já está na bancada da cozinha." });
}


/** Texto da placa À venda (mundo 2a.3): a entrada do terreno e o que falta, com o dinheiro e o cofrinho. */
export function textoDaPlaca(estado, terreno = 1) {
  const onde = terreno === 2 ? "nos fundos" : "ao lado";
  const falta = ENTRADA_DO_TERRENO_CENTAVOS - disponivel(estado);
  const conta = falta > 0 ? `Faltam ${dinheiro(falta)}, contando o dinheiro e o cofrinho.` : "O dinheiro e o cofrinho já cobrem a entrada.";
  // A compra do terreno ainda não existe: a placa diz isso nos dois casos (revisão do PR #45, achado 10).
  return `O terreno ${onde} está à venda. A entrada é de ${dinheiro(ENTRADA_DO_TERRENO_CENTAVOS)}. ${conta} A compra do terreno chega numa próxima versão do jogo.`;
}

export function melhorarEste(estado, objetoId, alvo = null) {
  return aplicarMelhoria(estado, objetoId, ofertaDeMelhoria(estado, objetoId, alvo)?.este);
}

export function melhorarConjunto(estado, objetoId) {
  return aplicarMelhoria(estado, objetoId, ofertaDeMelhoria(estado, objetoId)?.conjunto);
}

/** Uma escolha dos balões sem nível: "Ir ao Mercadão" no portão abre o rancho; as outras fecham com um aviso curto. */
export function escolherNoBalao(estado, objetoId, indice) {
  const balao = BALOES[objetoId];
  const escolha = balao?.escolhas[indice];
  if (!escolha || pausado(estado)) return estado;
  if (escolha === "Ir ao Mercadão") return estado.etapa === "rancho" ? abrirRancho(mudar(estado, { balao: null })) : mudar(estado, { balao: null, aviso: "As compras do mês já estão feitas." });
  if (escolha === "Cortar a grama") return jogarAcao(mudar(estado, { balao: null }), { tipo: "cortarGrama" });
  const aviso = escolha === "Fechar" ? null : `${escolha}: entra de verdade numa próxima etapa.`;
  return mudar(estado, { balao: null, aviso });
}

export const limparAviso = (estado) => (estado.aviso ? mudar(estado, { aviso: null }) : estado);
/** Recomeçar pede confirmação: o primeiro toque só pergunta. */
export const pedirRecomeco = (estado) => (naTelaInicial(estado) ? estado : mudar(estado, { confirmarRecomeco: true, menu: false }));
export const cancelarRecomeco = (estado) => (estado.confirmarRecomeco ? mudar(estado, { confirmarRecomeco: false }) : estado);
/** Recomeçar (confirmado): volta para a tela inicial, sem partida; o save é apagado. */
export const recomecar = (estado) => (estado.confirmarRecomeco ? criarEstadoInicial(null) : estado);

/** Nome do objeto para a lista acessível (3D e planta): com o nível, nos melhoráveis ("Cerca, nível 2 de 3"). */
export function rotuloDoObjeto(estado, id) {
  const objeto = objetoPorId(id);
  const oferta = ofertaDeMelhoria(estado, id);
  return oferta ? `${objeto.nome}, nível ${oferta.nivel} de 3` : objeto.nome;
}

const somaDe = (lancamentos, filtro) => lancamentos.filter(filtro).reduce((s, l) => s + l.valorCentavos, 0);
const daMelhoria = (l) => l.tipo === "imprevisto" && l.descricao.startsWith(PREFIXO_DA_MELHORIA);

/**
 * As linhas do balanço para o cartão, que somam o "Sobrou": o saldo que veio
 * do mês anterior, o salário, as contas, o cartão, a comida, as melhorias, os
 * imprevistos, o que foi guardado e o que foi tirado do cofrinho, e o resto
 * (se houver). O rendimento do cofrinho fica no próprio cofrinho e aparece
 * junto dele, não aqui. Sem linhas de valor zero, fora o salário.
 */
export function linhasDoBalanco(b) {
  const { lancamentos } = b;
  const contadas = [
    ["Salário", (l) => l.tipo === "renda"],
    ["Contas fixas", (l) => l.tipo === "conta"],
    ["Cartão", (l) => l.tipo === "cartao"],
    ["Comida", (l) => l.tipo === "minijogo"],
    ["Melhorias da casa", daMelhoria],
    ["Imprevistos", (l) => l.tipo === "imprevisto" && !daMelhoria(l)],
    ["Guardado no cofrinho", (l) => l.tipo === "reserva" && l.valorCentavos < 0],
    ["Tirado do cofrinho", (l) => l.tipo === "reserva" && l.valorCentavos > 0],
  ];
  const linhas = [{ rotulo: "Do mês anterior", valor: b.saldoInicialCentavos }, ...contadas.map(([rotulo, filtro]) => ({ rotulo, valor: somaDe(lancamentos, filtro) }))];
  const outros = b.saldoFinalCentavos - linhas.reduce((s, l) => s + l.valor, 0);
  linhas.push({ rotulo: "Outros", valor: outros });
  return linhas.filter((l) => l.rotulo === "Salário" || l.valor !== 0);
}

/**
 * A frase do fim do mês do núcleo em reais inteiros (como o resto da tela)
 * e com "cofrinho" no lugar de "reserva". O texto é do próprio núcleo, não de IA.
 */
export const fraseDoBalanco = (b) =>
  b.mensagemSituacao
    .replace(/,00\b/g, "")
    .replace(/([aA]) reserva de emergência/g, (_, a) => (a === "a" ? "o" : "O") + " cofrinho")
    .replace("na reserva", "no cofrinho");

/** Variação com sinal ("+5", "−3", "+R$ 100") ou "sem mudança", e a classe da cor. */
function variacaoDoMedidor(variacao, emDinheiro) {
  if (variacao === 0) return { variacaoTexto: "sem mudança", classe: "" };
  const valor = emDinheiro ? dinheiro(Math.abs(variacao)) : String(Math.abs(variacao));
  return { variacaoTexto: `${variacao > 0 ? "+" : "−"}${valor}`, classe: variacao > 0 ? "positivo" : "negativo" };
}

/**
 * Os medidores do cartão do balanço. A energia mostra a do mês que vem (vem
 * da saúde) comparada com a deste mês; a que sobrou não passa de um mês para outro.
 */
export function medidoresDoBalanco(b) {
  const rendeu = b.rendimentoReservaCentavos > 0 ? ` (rendeu ${dinheiro(b.rendimentoReservaCentavos)})` : "";
  return [
    { id: "saude", rotulo: "Saúde", valor: String(b.saudeFinal), variacao: b.saudeFinal - b.saudeInicial },
    { id: "energia", rotulo: "Energia no mês que vem", valor: String(b.energiaDoProximoMes), variacao: b.energiaDoProximoMes - b.energiaDoMes },
    { id: "bemEstar", rotulo: "Bem-estar", valor: String(b.bemEstarFinal), variacao: b.bemEstarFinal - b.bemEstarInicial },
    { id: "reserva", rotulo: `Cofrinho${rendeu}`, valor: dinheiro(b.reservaFinalCentavos), variacao: b.reservaFinalCentavos - b.reservaInicialCentavos, emDinheiro: true },
  ].map((m) => ({ ...m, ...variacaoDoMedidor(m.variacao, m.emDinheiro) }));
}

/**
 * A linha do total no rancho. Antes da primeira escolha, só a ida, explicada; depois, o total das semanas escolhidas com a ida.
 */
export function linhaDoTotalDoRancho(partida) {
  const { totalCentavos } = totalDoRancho(partida);
  const n = partida.rancho.pratos.length;
  const ida = partida.roteiro.idaAoMercadao;
  if (n === 0) {
    // Só a ida: o desconto de uma oferta boa, sozinho, daria um total negativo.
    const oferta = partida.rancho.oferta === "levar" ? " A oferta e os pratos" : " Os pratos";
    return { rotulo: ida.nome, valorCentavos: ida.custoCentavos, nota: `O transporte até o Mercadão.${oferta} entram no total quando você escolher a primeira semana.` };
  }
  const rotulo = n === 4 ? "Total do mês (4 semanas)" : n === 1 ? "Total da semana 1" : n === 2 ? "Total das semanas 1 e 2" : `Total das semanas 1 a ${n}`;
  return { rotulo, valorCentavos: totalCentavos, nota: `Com a ida ao Mercadão (${dinheiro(ida.custoCentavos)}).` };
}
