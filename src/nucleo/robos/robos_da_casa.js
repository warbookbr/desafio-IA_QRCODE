// Robôs da casa: jogadores automáticos com a mesma regra de comida e a mesma
// lista de desejos (as melhorias na ordem do catálogo). São o eval da casa
// (testes/robos_da_casa.test.js), que mede a lição de dinheiro numa grade de
// cenários: quem parcela paga juros, a parcela come a cesta e, no mês 24, quem
// juntou e comprou à vista tem mais patrimônio somado ao valor da casa. A
// saúde é só acompanhada, não é critério (plano da etapa 4).
//
// O apressado compra tudo o que quer assim que pode: no mês 1, todas as
// melhorias da lista que cabem no limite do cartão, parceladas, e as outras
// assim que o limite deixar (núcleo 5); não guarda reserva. O paciente guarda 10% da renda ("pague-se primeiro") e
// só compra à vista, com a reserva, quando sobra nela pelo menos a reserva
// mínima (o imprevisto dos robôs, R$ 600,00). Os dois compram a cesta até onde
// o dinheiro do mês cobre, sem lanches nem passeio. Plano da etapa 4 do núcleo.
import { melhoriaPeloId } from "../regras/casa.js";
import { CATALOGO_DA_CASA } from "../regras/valores_da_casa.js";
import { IMPREVISTO_DOS_ROBOS, cesta, reservaDoPoupador } from "./robos_do_mes.js";

/** Ordem em que os dois robôs querem as melhorias. */
export const LISTA_DE_DESEJOS = Object.freeze(CATALOGO_DA_CASA.map((m) => m.id));

/** O que o paciente deixa na reserva depois de comprar: o valor do imprevisto dos robôs. */
export const RESERVA_MINIMA_CENTAVOS = IMPREVISTO_DOS_ROBOS.valorCentavos;

const desejadas = (melhorias) => LISTA_DE_DESEJOS.filter((id) => !melhorias.includes(id));

/** A cesta até onde o dinheiro cobre. */
const comida = (disponivelCentavos, sorteio) => [cesta(Math.min(sorteio.precoCestaCentavos, Math.max(0, disponivelCentavos)), sorteio.precoCestaCentavos)];

/**
 * As melhorias que ainda faltam e cabem no limite do cartão que sobra, na
 * ordem da lista: o que passa do limite fica para um mês em que caiba (núcleo 5).
 */
function cabemNoLimite(ids, limiteDisponivelCentavos) {
  let disponivel = limiteDisponivelCentavos;
  return ids.filter((id) => {
    const preco = melhoriaPeloId(id).precoCentavos;
    if (preco > disponivel) return false;
    disponivel -= preco;
    return true;
  });
}

/** Compra no cartão, parceladas, todas as melhorias que ainda não tem e que o limite deixa; não guarda reserva. */
function apressado(estado, sorteio, casa) {
  return {
    guardarCentavos: 0,
    acoesDaCasa: cabemNoLimite(desejadas(casa.melhorias), casa.limiteDisponivelCentavos).map((id) => ({ comprar: { id, forma: "parcelado" } })),
    resultados: comida(estado.saldoCentavos, sorteio),
  };
}

/** Guarda 10% da renda e compra à vista, com a reserva, quando sobra a reserva mínima. */
function paciente(estado, sorteio, casa) {
  const guardarCentavos = Math.min(reservaDoPoupador(casa.rendaCentavos), Math.max(0, estado.saldoCentavos));
  const [id] = desejadas(casa.melhorias);
  const preco = id ? melhoriaPeloId(id).precoCentavos : 0;
  const podeComprar = id && casa.reservaCentavos + guardarCentavos - preco >= RESERVA_MINIMA_CENTAVOS;
  return {
    guardarCentavos,
    acoesDaCasa: podeComprar ? [{ retirarCentavos: preco }, { comprar: { id, forma: "a_vista" } }] : [],
    resultados: comida(estado.saldoCentavos - guardarCentavos, sorteio),
  };
}

export const ROBOS_DA_CASA = Object.freeze({ apressado, paciente });

/** Compra no cartão, no mês 1, as quatro melhorias mais baratas (todas menos a geladeira). */
function cartaoSemGeladeira(estado, sorteio, casa) {
  const quer = desejadas(casa.melhorias).filter((id) => id !== "ancora-geladeira");
  return { guardarCentavos: 0, acoesDaCasa: quer.map((id) => ({ comprar: { id, forma: "parcelado" } })), resultados: comida(estado.saldoCentavos, sorteio) };
}

/** Compra no cartão uma melhoria por mês, na ordem da lista. */
function umaPorMes(estado, sorteio, casa) {
  const [id] = desejadas(casa.melhorias);
  return { guardarCentavos: 0, acoesDaCasa: id ? [{ comprar: { id, forma: "parcelado" } }] : [], resultados: comida(estado.saldoCentavos, sorteio) };
}

/** Sem reserva: compra à vista com o saldo do mês assim que ele cobre a próxima melhoria e come o resto. */
function aVistaSemReserva(estado, sorteio, casa) {
  const [id] = desejadas(casa.melhorias);
  const preco = id ? melhoriaPeloId(id).precoCentavos : 0;
  const compra = id && preco <= estado.saldoCentavos;
  return {
    guardarCentavos: 0,
    acoesDaCasa: compra ? [{ comprar: { id, forma: "a_vista" } }] : [],
    resultados: comida(estado.saldoCentavos - (compra ? preco : 0), sorteio),
  };
}

/** Não guarda e não compra: só a cesta até onde o dinheiro cobre. */
function naoGuardaNaoCompra(estado, sorteio) {
  return { guardarCentavos: 0, resultados: comida(estado.saldoCentavos, sorteio) };
}

/** Robôs de controle da grade de cenários: variantes do apressado e quem não compra. */
export const ROBOS_DE_CONTROLE_DA_CASA = Object.freeze({ cartaoSemGeladeira, umaPorMes, aVistaSemReserva, naoGuardaNaoCompra });
