// Robô dos eventos (conteúdo, etapa 4): joga cada opção de cada evento com as
// regras do núcleo, em cada dificuldade, e acusa a opção que vence outra em
// tudo (docs/JOGO.md: "Nenhuma opção é dominante"). O gate de conteúdo faz a
// mesma conta por soma simples (resumo_dos_eventos.js); o robô passa pelo mês
// do núcleo de verdade: a renda, as contas da família (com o carro, o
// combustível e os documentos no lugar da passagem), as compras, o
// imprevisto, a reserva e o cartão (com os juros), o bem-estar (com a dívida,
// a coisa quebrada sem conserto e a volta para 60), a energia das semanas e as
// partidas de recuperação que ela permite.
//
// O evento é medido em vários momentos (CONTEXTOS_DO_ROBO): em cada semana do
// mês 1 e do mês 3 (antes e depois das compras do mês) e com duas famílias. A
// que reage compra a cesta planejada quando o saldo dá e, se não dá, corta até
// a parte mínima (70%); a que não corta compra a cesta inteira sempre. O que
// falta sai da reserva e só depois vai para o cartão (o fechamento do núcleo).
// Os custos de cada parcela são os cobrados na dificuldade (custoCobrado), os
// mesmos do resumo; a energia custa bem-estar (o cansaço) pela mesma função
// do resumo (energiaDaSemana), e a que cabe na semana sai dela. O leve ignorado entra como uma
// opção a mais. O risco é sorteado com a semente; a coisa quebrada conta no
// começo de cada mês seguinte, até o fim da janela. Cada medida é a diferença
// para a mesma família sem o evento, nos 6 meses a partir do evento (sete
// meses do núcleo, para a janela de 24 semanas caber inteira). O patrimônio do
// núcleo não sente a comida que a família deixou de comprar; o patrimônio sem
// piso desconta também a cesta cortada, e não satura. Os pares marcados como
// lição do evento, na dificuldade e na medida, saem da contagem. Plano da
// etapa 4.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import { LIMITE_VARIACAO_BEM_ESTAR, LIMITE_VARIACAO_SAUDE } from "../../nucleo/contrato/index.js";
import { cestaMinimaCentavos } from "../../nucleo/regras/equilibrio_da_saude.js";
import { aplicarImprevisto, aplicarResultado, avancarSemana, fecharMes, iniciarMes, iniciarPartida, inicioDoProximoMes } from "../../nucleo/regras/mes.js";
import { SEMANAS_DO_MES } from "../../nucleo/regras/semanas.js";
import { COMPRAS_PLANEJADAS_CENTAVOS } from "../../nucleo/regras/valores_do_mes.js";
import { PARTIDA_DE_RECUPERACAO, cesta } from "../../nucleo/robos/robos_do_mes.js";
import { valoresDoMesDaFamilia } from "../regras/bens.js";
import { CATALOGO_DE_BENS } from "../regras/catalogo.js";
import { COMO_FICA, DIFICULDADES_IDS, HORIZONTE_MESES, HORIZONTE_SEMANAS, bensIniciais } from "../regras/eventos.js";
import { dominanciasEntre, energiaDaSemana, metaAberta, opcoesDoEvento, parcelasDaOpcao, separarLicoes } from "../regras/resumo_dos_eventos.js";

/** As dificuldades medidas: todas, cada uma com a intensidade dela. */
export const DIFICULDADES_DO_ROBO = DIFICULDADES_IDS;
/** Sementes por opção quando algum risco do evento é sorteado (sem risco, o jogo é o mesmo em toda semente). */
export const SEMENTES_COM_RISCO = 30;
/** A parte mínima da cesta, abaixo da qual a saúde cai: o piso da família que reage. */
export const CESTA_MINIMA_CENTAVOS = cestaMinimaCentavos();

/** As famílias do robô: a que corta a cesta até a parte mínima e a que compra a cesta inteira. */
export const FAMILIAS_DO_ROBO = Object.freeze({
  que_reage: "Corta a cesta até a parte mínima quando o saldo não dá",
  que_nao_corta: "Compra a cesta inteira sempre; o que falta vai para a reserva e o cartão",
});
/** Meses em que o evento chega: o primeiro e um do meio da partida. */
export const MESES_DO_EVENTO = Object.freeze([1, 3]);

/** Cada momento e família em que o robô mede o catálogo: `{ mes, semana, familia }`. */
export const CONTEXTOS_DO_ROBO = Object.freeze(
  MESES_DO_EVENTO.flatMap((mes) =>
    Array.from({ length: SEMANAS_DO_MES }, (_, i) => i + 1).flatMap((semana) => Object.keys(FAMILIAS_DO_ROBO).map((familia) => Object.freeze({ mes, semana, familia }))),
  ),
);

/** O contexto da primeira medida: o evento na semana 1 do mês 1, antes das compras, com a família que reage. */
export const CONTEXTO_INICIAL = CONTEXTOS_DO_ROBO[0];

/**
 * Eixos do robô, com o lado melhor: dinheiro na semana do evento, patrimônio
 * no fim (o do núcleo e o sem piso), saúde e bem-estar somados mês a mês,
 * energia tirada e a meta que a opção abre. O rótulo da necessidade não entra.
 */
export const EIXOS_DO_ROBO = Object.freeze([
  Object.freeze(["dinheiroNaSemana", "maior"]),
  Object.freeze(["patrimonio", "maior"]),
  Object.freeze(["patrimonioSemPiso", "maior"]),
  Object.freeze(["saude", "maior"]),
  Object.freeze(["energia", "maior"]),
  Object.freeze(["bemEstar", "maior"]),
  Object.freeze(["metaAberta", "maior"]),
]);

const ID = "evento-do-robo";
/** A semana do evento contada desde o começo da partida (o mês 3 começa na semana 9). */
export const semanaAbsoluta = ({ mes, semana }) => (mes - 1) * SEMANAS_DO_MES + semana;
const mesesAJogar = ({ mes }) => mes + HORIZONTE_MESES;

function exigir(aplicado) {
  if (!aplicado.ok) throw new Error(`Ação do robô dos eventos recusada:\n${aplicado.erros.join("\n")}`);
  return aplicado.mes;
}

/** Efeitos por semana (contada desde o começo da partida) da opção na dificuldade, a partir de `inicio`, com os riscos sorteados pelo `aleatorio`. */
function agenda(opcao, dificuldade, inicio, aleatorio) {
  const semanas = new Map();
  const fim = inicio + HORIZONTE_SEMANAS - 1;
  const somar = (semana, { custoCentavos = 0, saude = 0, energia = 0, bemEstar = 0 }) => {
    if (semana > fim) return;
    const atual = semanas.get(semana) ?? { custoCentavos: 0, saude: 0, energia: 0, bemEstar: 0 };
    semanas.set(semana, {
      custoCentavos: atual.custoCentavos + custoCentavos,
      saude: atual.saude + saude,
      energia: atual.energia + energia,
      bemEstar: atual.bemEstar + bemEstar,
    });
  };
  const { parcelas, riscos } = parcelasDaOpcao(opcao, dificuldade, inicio);
  for (const parcela of parcelas) somar(parcela.semana, parcela);
  for (const risco of riscos) {
    if (aleatorio.proximo() * 10000 < risco.chancePontosBase) {
      somar(aleatorio.inteiro(risco.inicio + 1, risco.inicio + risco.emAteSemanas), { custoCentavos: risco.custoCentavos, bemEstar: risco.bemEstar });
    }
  }
  return semanas;
}

/** Aplica um ganho e variações de saúde e bem-estar como resultados do núcleo, em partes dentro do limite de uma partida. */
function aplicarVariacao(mes, { ganho, saude, bemEstar }) {
  let atual = mes;
  let falta = { ganho, saude, bemEstar };
  const parte = (valor, limite) => Math.max(-limite, Math.min(limite, valor));
  while (falta.ganho !== 0 || falta.saude !== 0 || falta.bemEstar !== 0) {
    const saudeAgora = parte(falta.saude, LIMITE_VARIACAO_SAUDE);
    const bemEstarAgora = parte(falta.bemEstar, LIMITE_VARIACAO_BEM_ESTAR);
    const resultado = { minijogo: ID, variacaoDinheiroCentavos: falta.ganho, variacaoSaude: saudeAgora, variacaoBemEstar: bemEstarAgora, itens: [], resumo: "Evento da semana." };
    atual = exigir(aplicarResultado(atual, resultado));
    falta = { ganho: 0, saude: falta.saude - saudeAgora, bemEstar: falta.bemEstar - bemEstarAgora };
  }
  return atual;
}

/** Aplica os efeitos de uma semana pelo núcleo: o custo como imprevisto; o ganho, a saúde e o bem-estar (com o cansaço da energia) como resultado. */
function aplicarEfeitos(mes, efeito) {
  let atual = mes;
  if (efeito.custoCentavos > 0) atual = exigir(aplicarImprevisto(atual, { descricao: "Evento da semana", valorCentavos: efeito.custoCentavos }));
  const daEnergia = energiaDaSemana(-efeito.energia);
  return aplicarVariacao(atual, { ganho: Math.max(0, -efeito.custoCentavos), saude: efeito.saude, bemEstar: efeito.bemEstar + daEnergia.bemEstar });
}

/** Tira a energia que o evento deve, até a que a semana tem; devolve o mês e o quanto tirou. */
function tirarEnergia(mes, devida) {
  const tirada = Math.min(devida, mes.energia);
  if (tirada === 0) return { mes, tirada };
  const resultado = { minijogo: ID, variacaoDinheiroCentavos: 0, variacaoSaude: 0, itens: [], resumo: "Cansaço do evento." };
  return { mes: exigir(aplicarResultado(mes, resultado, { custoEnergia: tirada, tipo: "recuperacao" })), tirada };
}

function recuperacao() {
  const { minijogo, variacaoSaude, resumo } = PARTIDA_DE_RECUPERACAO;
  return { minijogo, variacaoDinheiroCentavos: 0, variacaoSaude, itens: [], resumo };
}

/** A cesta da família que reage: a planejada se o saldo dá; senão, o saldo, sem descer da parte mínima. */
export const cestaQueCabe = (saldoCentavos) => Math.min(COMPRAS_PLANEJADAS_CENTAVOS, Math.max(CESTA_MINIMA_CENTAVOS, saldoCentavos));

const cestaDaFamilia = (familia, saldoCentavos) => (familia === "que_reage" ? cestaQueCabe(saldoCentavos) : COMPRAS_PLANEJADAS_CENTAVOS);

const valoresDaFamilia = new Map();
/** Renda e contas da família da dificuldade com a casa inicial (decisão 003): com carro, o combustível e os documentos no lugar da passagem. */
export function valoresDoMesDoRobo(dificuldade) {
  if (!valoresDaFamilia.has(dificuldade)) valoresDaFamilia.set(dificuldade, valoresDoMesDaFamilia(CATALOGO_DE_BENS, { dificuldade, bens: bensIniciais(dificuldade) }));
  return valoresDaFamilia.get(dificuldade);
}

/**
 * Joga os meses do contexto com a agenda de efeitos (null = sem evento) e
 * devolve as medidas absolutas: dinheiro (saldo mais reserva) logo depois da
 * semana do evento, patrimônio no fim (e o sem piso, que desconta a cesta
 * cortada), saúde e bem-estar somados no fim de cada mês e energia tirada.
 * `quebradoDesde` é a semana em que a coisa fica quebrada (ou null).
 */
function jogar({ semanas, quebradoDesde, semente, dificuldade, contexto }) {
  let inicio = iniciarPartida({ semente, dificuldade });
  const doEvento = semanaAbsoluta(contexto);
  const fimDaJanela = doEvento + HORIZONTE_SEMANAS - 1;
  let dinheiroNaSemana = null;
  let energiaDevida = 0;
  let energiaTirada = 0;
  let saude = 0;
  let bemEstar = 0;
  let cestaCortada = 0;
  let balanco = null;
  for (let numero = 1; numero <= mesesAJogar(contexto); numero += 1) {
    const primeiraDoMes = (numero - 1) * SEMANAS_DO_MES + 1;
    const quebrado = quebradoDesde !== null && quebradoDesde < primeiraDoMes && primeiraDoMes <= fimDaJanela;
    inicio = { ...inicio, quebradosSemConserto: quebrado ? 1 : 0 };
    let mes = iniciarMes(inicio, valoresDoMesDoRobo(dificuldade));
    for (let semana = 1; semana <= SEMANAS_DO_MES; semana += 1) {
      const absoluta = primeiraDoMes + semana - 1;
      const efeito = semanas?.get(absoluta);
      if (efeito) {
        mes = aplicarEfeitos(mes, efeito);
        energiaDevida += energiaDaSemana(-efeito.energia).energia;
      }
      if (absoluta === doEvento) dinheiroNaSemana = mes.saldoCentavos + mes.reservaCentavos;
      if (semana === 1) {
        const comprada = cestaDaFamilia(contexto.familia, mes.saldoCentavos);
        cestaCortada += COMPRAS_PLANEJADAS_CENTAVOS - comprada;
        mes = exigir(aplicarResultado(mes, cesta(comprada, COMPRAS_PLANEJADAS_CENTAVOS)));
      }
      const cansaco = tirarEnergia(mes, energiaDevida);
      mes = cansaco.mes;
      energiaDevida -= cansaco.tirada;
      energiaTirada += cansaco.tirada;
      const { custoEnergia } = PARTIDA_DE_RECUPERACAO;
      while (mes.energia >= custoEnergia) mes = exigir(aplicarResultado(mes, recuperacao(), { custoEnergia, tipo: "recuperacao" }));
      if (semana < SEMANAS_DO_MES) mes = exigir(avancarSemana(mes));
    }
    balanco = fecharMes(mes);
    saude += balanco.saudeFinal;
    bemEstar += balanco.bemEstarFinal;
    inicio = inicioDoProximoMes(balanco);
  }
  return { dinheiroNaSemana, patrimonio: balanco.patrimonioCentavos, patrimonioSemPiso: balanco.patrimonioCentavos - cestaCortada, saude, energia: -energiaTirada, bemEstar };
}

// O jogo só depende da agenda, da coisa quebrada, da dificuldade e do contexto
// (a semente sorteia o risco, que já está na agenda): sementes em que o risco
// sai na mesma semana, ou não sai, dão o mesmo jogo, guardado aqui.
const jogosFeitos = new Map();
const LIMITE_DA_MEMORIA = 100000;

function jogarComMemoria(pedido) {
  const { semanas, quebradoDesde, dificuldade, contexto } = pedido;
  const chave = JSON.stringify([dificuldade, contexto, quebradoDesde, semanas === null ? null : [...semanas].sort(([a], [b]) => a - b)]);
  if (!jogosFeitos.has(chave)) {
    if (jogosFeitos.size >= LIMITE_DA_MEMORIA) jogosFeitos.clear();
    jogosFeitos.set(chave, jogar(pedido));
  }
  return jogosFeitos.get(chave);
}

/** Semana em que a opção deixa a coisa quebrada (a do evento, ou a do urgente em que o leve ignorado vira), ou null. */
function quebradaDesde(opcao, inicio) {
  if (opcao.deixaQuebrado) return inicio;
  return opcao.depois ? quebradaDesde(opcao.depois.opcao, opcao.depois.naSemana) : null;
}

const comContexto = (contexto) => ({ ...CONTEXTO_INICIAL, ...contexto });

/**
 * Joga uma opção validada por 6 meses a partir do evento, numa dificuldade e
 * num contexto (`{ mes, semana, familia }`; a opção de ignorar precisa ter sido
 * montada com `inicio` na semana do contexto, semanaAbsoluta), e devolve as
 * medidas contra a mesma família sem o evento: `{ dinheiroNaSemana,
 * patrimonio, patrimonioSemPiso, saude, energia, bemEstar, necessidades }`
 * (centavos nos três primeiros; o risco é sorteado pela semente; as
 * necessidades são o rótulo, só para ler).
 */
export function jogarOpcao(opcao, { semente, dificuldade, contexto = CONTEXTO_INICIAL }) {
  const momento = comContexto(contexto);
  const inicio = semanaAbsoluta(momento);
  const semanas = agenda(opcao, dificuldade, inicio, criarAleatorio(semente));
  const com = jogarComMemoria({ semanas, quebradoDesde: quebradaDesde(opcao, inicio), semente, dificuldade, contexto: momento });
  const sem = jogarComMemoria({ semanas: null, quebradoDesde: null, semente: 1, dificuldade, contexto: momento });
  const medidas = Object.fromEntries(EIXOS_DO_ROBO.map(([eixo]) => [eixo, eixo === "metaAberta" ? metaAberta(opcao) : com[eixo] - sem[eixo]]));
  return { ...medidas, necessidades: Object.fromEntries(Object.entries(opcao.necessidades).map(([necessidade, { fica }]) => [necessidade, COMO_FICA[fica]])) };
}

const media = (lista, campo) => lista.reduce((soma, item) => soma + item[campo], 0) / lista.length;

/**
 * Joga todas as opções de um evento validado numa dificuldade e num contexto
 * (nas mesmas sementes, a partir de `semente`; várias só quando há risco), com
 * a de ignorar no leve, e devolve `{ opcoes: { id → médias }, dominancias,
 * licoes }`. `eventos` é a lista validada (o leve ignorado vira um urgente dela).
 */
export function avaliarEvento(evento, eventos, { semente = 1, sementesComRisco = SEMENTES_COM_RISCO, dificuldade, contexto = CONTEXTO_INICIAL }) {
  const momento = comContexto(contexto);
  const inicio = semanaAbsoluta(momento);
  const opcoes = opcoesDoEvento(evento, eventos, { dificuldade, inicio });
  const temRisco = opcoes.some((o) => parcelasDaOpcao(o, dificuldade, inicio).riscos.length > 0);
  const quantas = temRisco ? sementesComRisco : 1;
  const medidas = Object.fromEntries(
    opcoes.map((opcao) => {
      const jogos = Array.from({ length: quantas }, (_, i) => jogarOpcao(opcao, { semente: semente + i, dificuldade, contexto: momento }));
      const medias = Object.fromEntries(EIXOS_DO_ROBO.map(([eixo]) => [eixo, media(jogos, eixo)]));
      return [opcao.id, { ...medias, necessidades: jogos[0].necessidades }];
    }),
  );
  const pares = dominanciasEntre(medidas, EIXOS_DO_ROBO);
  const { contam, licoes } = separarLicoes(evento, pares, { dificuldade, medida: `robo_${momento.familia}` });
  return { opcoes: medidas, dominancias: contam, licoes };
}

/** Joga o catálogo inteiro numa dificuldade e num contexto: `{ eventos, opcoes, dominancias: [{ evento, dominante, dominada, eixos }], licoes, medidas }`. */
export function avaliarCatalogo(eventos, opcoes) {
  const avaliados = eventos.map((evento) => [evento, avaliarEvento(evento, eventos, opcoes)]);
  const marcar = (campo) => avaliados.flatMap(([evento, avaliado]) => avaliado[campo].map((d) => ({ evento: evento.id, ...d })));
  return {
    eventos: eventos.length,
    opcoes: avaliados.reduce((soma, [, avaliado]) => soma + Object.keys(avaliado.opcoes).length, 0),
    dominancias: marcar("dominancias"),
    licoes: marcar("licoes"),
    medidas: Object.fromEntries(avaliados.map(([evento, avaliado]) => [evento.id, avaliado.opcoes])),
  };
}

/**
 * Joga o catálogo numa dificuldade em todos os contextos do robô e devolve
 * `{ porContexto: [{ contexto, eventos, opcoes, dominancias, licoes, medidas }],
 * maximo, dominancias, licoes }`: `maximo` é o maior número de pares
 * dominantes num contexto, e as listas juntam os pares de todos, com o contexto.
 */
export function avaliarEmTodosOsContextos(eventos, { semente = 1, sementesComRisco = SEMENTES_COM_RISCO, dificuldade, contextos = CONTEXTOS_DO_ROBO }) {
  const porContexto = contextos.map((contexto) => ({ contexto, ...avaliarCatalogo(eventos, { semente, sementesComRisco, dificuldade, contexto }) }));
  const juntar = (campo) => porContexto.flatMap(({ contexto, [campo]: lista }) => lista.map((par) => ({ ...par, contexto })));
  return {
    porContexto,
    maximo: Math.max(...porContexto.map((c) => c.dominancias.length)),
    dominancias: juntar("dominancias"),
    licoes: juntar("licoes"),
  };
}
