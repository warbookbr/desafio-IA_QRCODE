// Robô dos eventos (conteúdo, etapa 4): joga cada opção de cada evento por 6
// meses com as regras do núcleo, em cada dificuldade, e acusa a opção que vence
// outra em tudo (docs/JOGO.md: "Nenhuma opção é dominante"). O gate de conteúdo
// faz a mesma conta por soma simples (resumo_dos_eventos.js); o robô passa pelo
// mês do núcleo de verdade: a renda, as contas, as compras, o imprevisto, a
// reserva e o cartão (com os juros), o bem-estar (com a dívida, a coisa
// quebrada sem conserto e a volta para 60), a energia das semanas e as partidas
// de recuperação que ela permite.
//
// A família reage ao evento: compra a cesta planejada quando o saldo dá e, se
// não dá, corta o que não é essencial (a cesta desce até a parte mínima, 70%,
// abaixo da qual a saúde cai); o que ainda falta sai da reserva e só depois vai
// para o cartão (o fechamento do núcleo). Os custos de cada parcela são os
// cobrados na dificuldade (custoCobrado: o imprevisto com a intensidade, a
// tabela igual, o dia de trabalho pela renda), os mesmos do resumo. O leve
// ignorado entra como uma opção a mais. O evento chega na semana 1 do mês 1; o
// risco é sorteado com a semente (sai com a chance, numa semana até o prazo); a
// coisa quebrada conta no começo dos meses 2 a 6. A energia que o evento tira
// sai da energia da semana (a que falta sai nas semanas seguintes) e deixa de
// virar partida de recuperação. Cada medida é a diferença para a mesma família
// sem o evento. Os pares marcados como lição do evento saem da contagem.
// Plano da etapa 4.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";
import { cestaMinimaCentavos } from "../../nucleo/regras/equilibrio_da_saude.js";
import { aplicarImprevisto, aplicarResultado, avancarSemana, fecharMes, iniciarMes, iniciarPartida, inicioDoProximoMes } from "../../nucleo/regras/mes.js";
import { SEMANAS_DO_MES } from "../../nucleo/regras/semanas.js";
import { COMPRAS_PLANEJADAS_CENTAVOS } from "../../nucleo/regras/valores_do_mes.js";
import { PARTIDA_DE_RECUPERACAO, cesta } from "../../nucleo/robos/robos_do_mes.js";
import { COMO_FICA, DIFICULDADES_IDS, HORIZONTE_MESES, HORIZONTE_SEMANAS } from "../regras/eventos.js";
import { dominanciasEntre, ehLicao, opcoesDoEvento, parcelasDaOpcao } from "../regras/resumo_dos_eventos.js";

export const MESES_DO_ROBO = HORIZONTE_MESES;
/** As dificuldades medidas: todas, cada uma com a intensidade dela. */
export const DIFICULDADES_DO_ROBO = DIFICULDADES_IDS;
/** Sementes por opção quando algum risco do evento é sorteado (sem risco, o jogo é o mesmo em toda semente). */
export const SEMENTES_COM_RISCO = 30;
/** A cesta da família que reage: a planejada quando o saldo dá, nunca abaixo da parte mínima. */
export const CESTA_MINIMA_CENTAVOS = cestaMinimaCentavos();

/** Eixos do robô, com o lado melhor: dinheiro na semana do evento, patrimônio no mês 6, saúde e bem-estar somados mês a mês e energia tirada; as necessidades entram uma por uma. */
export const EIXOS_DO_ROBO = Object.freeze([
  Object.freeze(["dinheiroNaSemana", "maior"]),
  Object.freeze(["patrimonio", "maior"]),
  Object.freeze(["saude", "maior"]),
  Object.freeze(["energia", "maior"]),
  Object.freeze(["bemEstar", "maior"]),
]);

const ID = "evento-do-robo";

function exigir(aplicado) {
  if (!aplicado.ok) throw new Error(`Ação do robô dos eventos recusada:\n${aplicado.erros.join("\n")}`);
  return aplicado.mes;
}

/** Efeitos por semana (1 a 24) da opção na dificuldade, com os riscos sorteados pelo `aleatorio`. */
function agenda(opcao, dificuldade, aleatorio) {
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
  const { parcelas, riscos } = parcelasDaOpcao(opcao, dificuldade);
  for (const parcela of parcelas) somar(parcela.semana, parcela);
  for (const risco of riscos) {
    if (aleatorio.proximo() * 10000 < risco.chancePontosBase) {
      somar(aleatorio.inteiro(risco.inicio + 1, risco.inicio + risco.emAteSemanas), { custoCentavos: risco.custoCentavos, bemEstar: risco.bemEstar });
    }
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

/** A cesta da família que reage: a planejada se o saldo dá; senão, o saldo, sem descer da parte mínima. */
export const cestaQueCabe = (saldoCentavos) => Math.min(COMPRAS_PLANEJADAS_CENTAVOS, Math.max(CESTA_MINIMA_CENTAVOS, saldoCentavos));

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
    for (let semana = 1; semana <= SEMANAS_DO_MES; semana += 1) {
      const efeito = semanas?.get((numero - 1) * SEMANAS_DO_MES + semana);
      if (efeito) {
        mes = aplicarEfeitos(mes, efeito);
        energiaDevida -= efeito.energia;
      }
      if (numero === 1 && semana === 1) dinheiroNaSemana = mes.saldoCentavos + mes.reservaCentavos;
      if (semana === 1) mes = exigir(aplicarResultado(mes, cesta(cestaQueCabe(mes.saldoCentavos), COMPRAS_PLANEJADAS_CENTAVOS)));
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

const quebradaNaJanela = (opcao) => opcao.deixaQuebrado || (opcao.depois ? quebradaNaJanela(opcao.depois.opcao) : false);

/**
 * Joga uma opção validada (ou a de ignorar) por 6 meses numa dificuldade e
 * devolve as medidas contra a família sem o evento: `{ dinheiroNaSemana,
 * patrimonio, saude, energia, bemEstar, necessidades }` (centavos nos dois
 * primeiros; o risco é sorteado pela semente).
 */
export function jogarOpcao(opcao, { semente, dificuldade }) {
  const semanas = agenda(opcao, dificuldade, criarAleatorio(semente));
  const com = jogarComMemoria({ semanas, deixaQuebrado: quebradaNaJanela(opcao), semente, dificuldade });
  const sem = semEvento(dificuldade);
  return {
    dinheiroNaSemana: com.dinheiroNaSemana - sem.dinheiroNaSemana,
    patrimonio: com.patrimonio - sem.patrimonio,
    saude: com.saude - sem.saude,
    energia: com.energia - sem.energia,
    bemEstar: com.bemEstar - sem.bemEstar,
    necessidades: Object.fromEntries(Object.entries(opcao.necessidades).map(([necessidade, { fica }]) => [necessidade, COMO_FICA[fica]])),
  };
}

const media = (lista, campo) => lista.reduce((soma, item) => soma + item[campo], 0) / lista.length;

/**
 * Joga todas as opções de um evento validado numa dificuldade (nas mesmas
 * sementes, a partir de `semente`; várias só quando há risco), com a de ignorar
 * no leve, e devolve `{ opcoes: { id → médias }, dominancias, licoes }`.
 * `eventos` é a lista validada (o leve ignorado vira um urgente dela).
 */
export function avaliarEvento(evento, eventos, { semente = 1, sementesComRisco = SEMENTES_COM_RISCO, dificuldade }) {
  const opcoes = opcoesDoEvento(evento, eventos, { dificuldade });
  const temRisco = opcoes.some((o) => parcelasDaOpcao(o, dificuldade).riscos.length > 0);
  const quantas = temRisco ? sementesComRisco : 1;
  const medidas = Object.fromEntries(
    opcoes.map((opcao) => {
      const jogos = Array.from({ length: quantas }, (_, i) => jogarOpcao(opcao, { semente: semente + i, dificuldade }));
      const medias = Object.fromEntries(EIXOS_DO_ROBO.map(([eixo]) => [eixo, media(jogos, eixo)]));
      return [opcao.id, { ...medias, necessidades: jogos[0].necessidades }];
    }),
  );
  const eixos = [...EIXOS_DO_ROBO, ...evento.afeta.map((necessidade) => [`necessidades.${necessidade}`, "maior"])];
  const pares = dominanciasEntre(medidas, eixos);
  return { opcoes: medidas, dominancias: pares.filter((p) => !ehLicao(evento, p)), licoes: pares.filter((p) => ehLicao(evento, p)) };
}

/** Joga o catálogo inteiro numa dificuldade: `{ eventos, opcoes, dominancias: [{ evento, dominante, dominada, eixos }], licoes }`. */
export function avaliarCatalogo(eventos, opcoes) {
  const avaliados = eventos.map((evento) => [evento, avaliarEvento(evento, eventos, opcoes)]);
  const marcar = (campo) => avaliados.flatMap(([evento, avaliado]) => avaliado[campo].map((d) => ({ evento: evento.id, ...d })));
  return {
    eventos: eventos.length,
    opcoes: avaliados.reduce((soma, [, avaliado]) => soma + Object.keys(avaliado.opcoes).length, 0),
    dominancias: marcar("dominancias"),
    licoes: marcar("licoes"),
  };
}
