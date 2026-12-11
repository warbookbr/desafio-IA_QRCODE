// Robô dos eventos (conteúdo, etapa 4): joga cada opção de cada evento por 6
// meses com as regras do núcleo e acusa a opção que vence outra em tudo
// (docs/JOGO.md: "Nenhuma opção é dominante"). O gate de conteúdo faz a mesma
// conta por soma simples (resumoDaOpcao); o robô passa pelo mês do núcleo de
// verdade: a renda, as contas, as compras planejadas, o imprevisto que vai para
// a reserva e o cartão (com os juros), o bem-estar (com a dívida, a coisa
// quebrada sem conserto e a volta para 60), a energia das semanas e as partidas
// de recuperação que ela permite.
//
// A família é a da dificuldade tranquila, a que começa com reserva (R$ 1.000,00)
// e algum saldo, comprando as compras planejadas todo mês: assim um custo de
// evento sai do saldo ou da reserva e só o grande vai para o cartão. Sem
// reserva (normal e apertada), todo custo vira dívida, e a perda de bem-estar
// do cartão (-4 no rotativo) passa por cima das outras diferenças: a opção mais
// barata vence quase sempre. Essas contagens saem no eval só acompanhadas, para
// a etapa 6 do núcleo calibrar a dívida contra os eventos. O evento chega na
// semana 1 do mês 1: o "agora" e a primeira vez do que se repete nessa semana,
// o que se repete por semana nas seguintes e o que se repete por mês na semana
// 1 dos meses seguintes; o risco é sorteado com a semente (sai com a chance,
// numa semana até o prazo); a coisa quebrada conta no começo dos meses 2 a 6.
// A energia que o evento tira sai da energia da semana (a que falta sai nas
// semanas seguintes) e deixa de virar partida de recuperação. Cada medida é a
// diferença para a mesma família sem o evento. Plano da etapa 4.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import { aplicarImprevisto, aplicarResultado, avancarSemana, fecharMes, iniciarMes, iniciarPartida, inicioDoProximoMes } from "../../nucleo/regras/mes.js";
import { SEMANAS_DO_MES } from "../../nucleo/regras/semanas.js";
import { COMPRAS_PLANEJADAS_CENTAVOS } from "../../nucleo/regras/valores_do_mes.js";
import { PARTIDA_DE_RECUPERACAO, cesta } from "../../nucleo/robos/robos_do_mes.js";
import { COMO_FICA, HORIZONTE_MESES, HORIZONTE_SEMANAS, SEMANAS_DO_PERIODO, dominanciasEntre, vezesNaJanela } from "../regras/eventos.js";

export const MESES_DO_ROBO = HORIZONTE_MESES;
/** A família com reserva (plano da etapa 4, decisões). */
export const DIFICULDADE_DO_ROBO = "tranquila";
/** Sementes por opção quando algum risco do evento é sorteado (sem risco, o jogo é o mesmo em toda semente). */
export const SEMENTES_COM_RISCO = 30;

/** Eixos do robô, com o lado melhor: dinheiro na semana do evento, patrimônio no mês 6, saúde e bem-estar somados mês a mês, energia tirada e necessidades. */
export const EIXOS_DO_ROBO = Object.freeze([
  Object.freeze(["dinheiroNaSemana", "maior"]),
  Object.freeze(["patrimonio", "maior"]),
  Object.freeze(["saude", "maior"]),
  Object.freeze(["energia", "maior"]),
  Object.freeze(["bemEstar", "maior"]),
  Object.freeze(["necessidades", "maior"]),
]);

const ID = "evento-do-robo";

function exigir(aplicado) {
  if (!aplicado.ok) throw new Error(`Ação do robô dos eventos recusada:\n${aplicado.erros.join("\n")}`);
  return aplicado.mes;
}

/** Efeitos por semana (1 a 24) da opção, com o risco sorteado pelo `aleatorio`. */
function agenda(opcao, aleatorio) {
  const semanas = new Map();
  const somar = (semana, { custoCentavos = 0, saude = 0, energia = 0, bemEstar = 0 }) => {
    if (semana > HORIZONTE_SEMANAS) return;
    const atual = semanas.get(semana) ?? { custoCentavos: 0, saude: 0, energia: 0, bemEstar: 0 };
    semanas.set(semana, {
      custoCentavos: atual.custoCentavos + custoCentavos,
      saude: atual.saude + saude,
      energia: atual.energia + energia,
      bemEstar: atual.bemEstar + bemEstar,
    });
  };
  somar(1, opcao.agora);
  const longo = opcao.aoLongoDoTempo;
  for (let vez = 0; vez < vezesNaJanela(longo); vez += 1) somar(1 + vez * SEMANAS_DO_PERIODO[longo.por], longo);
  if (opcao.risco !== null && aleatorio.proximo() * 10000 < opcao.risco.chancePontosBase) {
    somar(aleatorio.inteiro(2, 1 + opcao.risco.emAteSemanas), { custoCentavos: opcao.risco.custoCentavos, bemEstar: opcao.risco.bemEstar });
  }
  return semanas;
}

/** Aplica os efeitos de uma semana pelo núcleo: o custo como imprevisto, o ganho, a saúde e o bem-estar como um resultado. */
function aplicarEfeitos(mes, efeito) {
  let atual = mes;
  if (efeito.custoCentavos > 0) atual = exigir(aplicarImprevisto(atual, { descricao: "Evento da semana", valorCentavos: efeito.custoCentavos }));
  const ganho = Math.max(0, -efeito.custoCentavos);
  if (ganho > 0 || efeito.saude !== 0 || efeito.bemEstar !== 0) {
    atual = exigir(
      aplicarResultado(atual, { minijogo: ID, variacaoDinheiroCentavos: ganho, variacaoSaude: efeito.saude, variacaoBemEstar: efeito.bemEstar, itens: [], resumo: "Evento da semana." }),
    );
  }
  return atual;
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

/**
 * Joga 6 meses com a agenda de efeitos (null = sem evento) e devolve as medidas
 * absolutas: dinheiro (saldo mais reserva) logo depois do evento, patrimônio no
 * fim do mês 6, saúde e bem-estar somados no fim de cada mês e energia tirada.
 */
function jogar({ semanas, deixaQuebrado, semente, dificuldade }) {
  let inicio = iniciarPartida({ semente, dificuldade });
  let dinheiroNaSemana = null;
  let energiaDevida = 0;
  let energiaTirada = 0;
  let saude = 0;
  let bemEstar = 0;
  let balanco = null;
  for (let numero = 1; numero <= MESES_DO_ROBO; numero += 1) {
    if (deixaQuebrado && numero > 1) inicio = { ...inicio, quebradosSemConserto: 1 };
    let mes = iniciarMes(inicio);
    mes = exigir(aplicarResultado(mes, cesta(COMPRAS_PLANEJADAS_CENTAVOS, COMPRAS_PLANEJADAS_CENTAVOS)));
    for (let semana = 1; semana <= SEMANAS_DO_MES; semana += 1) {
      const efeito = semanas?.get((numero - 1) * SEMANAS_DO_MES + semana);
      if (efeito) {
        mes = aplicarEfeitos(mes, efeito);
        energiaDevida -= efeito.energia;
      }
      if (numero === 1 && semana === 1) dinheiroNaSemana = mes.saldoCentavos + mes.reservaCentavos;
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
  return { dinheiroNaSemana, patrimonio: balanco.patrimonioCentavos, saude, energia: -energiaTirada, bemEstar };
}

// O jogo só depende da agenda, da coisa quebrada e da dificuldade (a semente
// sorteia o risco, que já está na agenda): sementes em que o risco sai na mesma
// semana, ou não sai, dão o mesmo jogo, guardado aqui.
const jogosFeitos = new Map();
const LIMITE_DA_MEMORIA = 5000;

function jogarComMemoria({ semanas, deixaQuebrado, semente, dificuldade }) {
  const chave = JSON.stringify([dificuldade, deixaQuebrado, [...semanas].sort(([a], [b]) => a - b)]);
  if (!jogosFeitos.has(chave)) {
    if (jogosFeitos.size >= LIMITE_DA_MEMORIA) jogosFeitos.clear();
    jogosFeitos.set(chave, jogar({ semanas, deixaQuebrado, semente, dificuldade }));
  }
  return jogosFeitos.get(chave);
}

const familiaSemEvento = new Map();

/** A família sem o evento (não depende da semente: o robô só sorteia o risco). */
function semEvento(dificuldade) {
  if (!familiaSemEvento.has(dificuldade)) familiaSemEvento.set(dificuldade, jogar({ semanas: null, deixaQuebrado: false, semente: 1, dificuldade }));
  return familiaSemEvento.get(dificuldade);
}

/**
 * Joga uma opção validada por 6 meses e devolve as medidas contra a família
 * sem o evento: `{ dinheiroNaSemana, patrimonio, saude, energia, bemEstar,
 * necessidades }` (centavos nos dois primeiros; o risco é sorteado pela semente).
 */
export function jogarOpcao(opcao, { semente, dificuldade = DIFICULDADE_DO_ROBO }) {
  const semanas = agenda(opcao, criarAleatorio(semente));
  const com = jogarComMemoria({ semanas, deixaQuebrado: opcao.deixaQuebrado, semente, dificuldade });
  const sem = semEvento(dificuldade);
  return {
    dinheiroNaSemana: com.dinheiroNaSemana - sem.dinheiroNaSemana,
    patrimonio: com.patrimonio - sem.patrimonio,
    saude: com.saude - sem.saude,
    energia: com.energia - sem.energia,
    bemEstar: com.bemEstar - sem.bemEstar,
    necessidades: Object.values(opcao.necessidades).reduce((soma, { fica }) => soma + COMO_FICA[fica], 0),
  };
}

const media = (lista, campo) => lista.reduce((soma, item) => soma + item[campo], 0) / lista.length;

/**
 * Joga todas as opções de um evento validado (nas mesmas sementes, a partir de
 * `semente`; várias só quando há risco) e devolve `{ opcoes: { id → médias },
 * dominancias: [{ dominante, dominada, eixos }] }`.
 */
export function avaliarEvento(evento, { semente = 1, sementesComRisco = SEMENTES_COM_RISCO, dificuldade = DIFICULDADE_DO_ROBO } = {}) {
  const quantas = evento.opcoes.some((o) => o.risco !== null) ? sementesComRisco : 1;
  const opcoes = Object.fromEntries(
    evento.opcoes.map((opcao) => {
      const jogos = Array.from({ length: quantas }, (_, i) => jogarOpcao(opcao, { semente: semente + i, dificuldade }));
      return [opcao.id, Object.fromEntries(EIXOS_DO_ROBO.map(([eixo]) => [eixo, media(jogos, eixo)]))];
    }),
  );
  return { opcoes, dominancias: dominanciasEntre(opcoes, EIXOS_DO_ROBO) };
}

/** Joga o catálogo inteiro: `{ eventos, opcoes, dominancias: [{ evento, dominante, dominada, eixos }] }`. */
export function avaliarCatalogo(eventos, opcoes = {}) {
  const dominancias = eventos.flatMap((evento) => avaliarEvento(evento, opcoes).dominancias.map((d) => ({ evento: evento.id, ...d })));
  return { eventos: eventos.length, opcoes: eventos.reduce((soma, e) => soma + e.opcoes.length, 0), dominancias };
}
