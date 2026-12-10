// Robôs da casa: dois jogadores automáticos com a mesma regra de comida e a
// mesma lista de desejos (as melhorias na ordem do catálogo). São o eval da
// casa (testes/robos_da_casa.test.js): juntar antes e comprar à vista precisa
// terminar melhor, em patrimônio e em saúde, que comprar cedo no cartão.
//
// O apressado compra tudo o que quer assim que pode: no mês 1, todas as
// melhorias da lista, parceladas no cartão, e não guarda reserva. O paciente guarda 10% da renda ("pague-se primeiro") e
// só compra à vista, com a reserva, quando sobra nela pelo menos a reserva
// mínima (o imprevisto dos robôs, R$ 600,00). Os dois compram a cesta até onde
// o dinheiro do mês cobre, sem lanches nem passeio. Plano da etapa 4 do núcleo.
import { melhoriaPeloId } from "../regras/casa.js";
import { CATALOGO_DA_CASA } from "../regras/valores_da_casa.js";
import { IMPREVISTO_DOS_ROBOS, RESERVA_DO_POUPADOR_CENTAVOS, cesta } from "./robos_do_mes.js";

/** Ordem em que os dois robôs querem as melhorias. */
export const LISTA_DE_DESEJOS = Object.freeze(CATALOGO_DA_CASA.map((m) => m.id));

/** O que o paciente deixa na reserva depois de comprar: o valor do imprevisto dos robôs. */
export const RESERVA_MINIMA_CENTAVOS = IMPREVISTO_DOS_ROBOS.valorCentavos;

const desejadas = (melhorias) => LISTA_DE_DESEJOS.filter((id) => !melhorias.includes(id));

/** A cesta até onde o dinheiro cobre. */
const comida = (disponivelCentavos, sorteio) => [cesta(Math.min(sorteio.precoCestaCentavos, Math.max(0, disponivelCentavos)), sorteio.precoCestaCentavos)];

/** Compra no cartão, parceladas, todas as melhorias que ainda não tem; não guarda reserva. */
function apressado(estado, sorteio, casa) {
  return {
    guardarCentavos: 0,
    acoesDaCasa: desejadas(casa.melhorias).map((id) => ({ comprar: { id, forma: "parcelado" } })),
    resultados: comida(estado.saldoCentavos, sorteio),
  };
}

/** Guarda 10% da renda e compra à vista, com a reserva, quando sobra a reserva mínima. */
function paciente(estado, sorteio, casa) {
  const guardarCentavos = Math.min(RESERVA_DO_POUPADOR_CENTAVOS, Math.max(0, estado.saldoCentavos));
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
