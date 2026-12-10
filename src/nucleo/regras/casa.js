// A casa em regras puras: as vantagens das melhorias (com os tetos), a
// conferência das melhorias, a compra à vista ou parcelada no cartão e o custo
// do parcelamento. Valores em valores_da_casa.js; quem segue a linha do mês é
// mes.js. Plano da etapa 4 do núcleo.
import { parcelaDoParcelamento } from "./consequencias.js";
import { VALORES_DAS_CONSEQUENCIAS } from "./valores_das_consequencias.js";
import { CATALOGO_DA_CASA, FORMAS_DE_PAGAMENTO, TETOS_DA_CASA } from "./valores_da_casa.js";

/** Melhoria do catálogo pelo id, ou undefined. */
export function melhoriaPeloId(id, catalogo = CATALOGO_DA_CASA) {
  return catalogo.find((m) => m.id === id);
}

/** Erros de uma lista de melhorias da casa: id desconhecido ou repetido. */
export function errosDasMelhorias(melhorias, catalogo = CATALOGO_DA_CASA) {
  const erros = [];
  const vistas = new Set();
  melhorias.forEach((id, indice) => {
    if (!melhoriaPeloId(id, catalogo)) erros.push(`melhorias[${indice}]: "${id}" não está no catálogo da casa.`);
    else if (vistas.has(id)) erros.push(`melhorias[${indice}]: "${id}" está repetida; cada melhoria entra uma vez.`);
    vistas.add(id);
  });
  return erros;
}

/**
 * Vantagens de um mês para as melhorias da casa, cortadas nos tetos, na ordem
 * das melhorias: `{ economiaCentavos, saude, energia, lancamentos }`, com um
 * lançamento `casa` (positivo) por melhoria que economiza.
 */
export function vantagensDaCasa(melhorias, catalogo = CATALOGO_DA_CASA, tetos = TETOS_DA_CASA) {
  const restante = { economia: tetos.economiaCentavos, saude: tetos.saude, energia: tetos.energia };
  const lancamentos = [];
  for (const id of melhorias) {
    const { tipo, valor, descricao } = melhoriaPeloId(id, catalogo).vantagem;
    const aplicado = Math.min(valor, restante[tipo]);
    restante[tipo] -= aplicado;
    if (tipo === "economia" && aplicado > 0) lancamentos.push({ tipo: "casa", descricao, valorCentavos: aplicado });
  }
  return {
    economiaCentavos: tetos.economiaCentavos - restante.economia,
    saude: tetos.saude - restante.saude,
    energia: tetos.energia - restante.energia,
    lancamentos,
  };
}

/** Soma dos preços das melhorias da casa, em centavos (sem depreciação). */
export function valorDasMelhorias(melhorias, catalogo = CATALOGO_DA_CASA) {
  return melhorias.reduce((soma, id) => soma + melhoriaPeloId(id, catalogo).precoCentavos, 0);
}

/**
 * Custo de parcelar um preço no cartão, pelas regras do parcelamento da etapa 3
 * (taxa do parcelado, parcelas fixas da tabela Price): a parcela, o número de
 * parcelas, o total e os juros (total menos o preço), em centavos inteiros.
 */
export function custoDoParcelamento(precoCentavos) {
  const parcelaCentavos = parcelaDoParcelamento(precoCentavos);
  const parcelas = VALORES_DAS_CONSEQUENCIAS.parcelasDoParcelamento.valor;
  const totalCentavos = parcelaCentavos * parcelas;
  return { parcelaCentavos, parcelas, totalCentavos, jurosCentavos: totalCentavos - precoCentavos };
}

/**
 * Compra de uma melhoria num mês: devolve `{ erros }` ou `{ mudanca }`, os
 * campos do mês que mudam. À vista sai do saldo e só com saldo que cubra o
 * preço; parcelado entra no parcelado do cartão (todo ele refeito em parcelas
 * fixas) e na dívida original (teto de encargos), sem mexer no saldo agora.
 */
export function compraDeMelhoria(mes, { id, forma }, catalogo = CATALOGO_DA_CASA) {
  const melhoria = melhoriaPeloId(id, catalogo);
  if (!melhoria) return { erros: [`pedido.id: "${id}" não está no catálogo da casa.`] };
  if (!FORMAS_DE_PAGAMENTO.includes(forma)) {
    return { erros: [`pedido.forma: precisa ser ${FORMAS_DE_PAGAMENTO.map((f) => `"${f}"`).join(" ou ")}; recebi "${forma}".`] };
  }
  if (mes.melhorias.includes(id)) return { erros: [`A casa já tem ${melhoria.nome.toLowerCase()} (${id}).`] };
  const preco = melhoria.precoCentavos;
  const compra = { id, nome: melhoria.nome, forma, precoCentavos: preco };
  const casa = { melhorias: [...mes.melhorias, id], melhoriasCompradas: [...mes.melhoriasCompradas, compra] };
  if (forma === "a_vista") {
    if (preco > mes.saldoCentavos) {
      return { erros: [`O saldo do mês (${mes.saldoCentavos}) não cobre o preço de ${melhoria.nome} (${preco}): à vista, só com o dinheiro na mão.`] };
    }
    return {
      mudanca: {
        ...casa,
        saldoCentavos: mes.saldoCentavos - preco,
        lancamentos: [...mes.lancamentos, { tipo: "melhoria", descricao: `Compra à vista: ${melhoria.nome}`, valorCentavos: -preco }],
      },
    };
  }
  const parceladoCentavos = mes.parceladoCentavos + preco;
  if (!Number.isSafeInteger(parceladoCentavos)) {
    return { erros: [`O parcelado ficaria grande demais para ser exato em centavos (${parceladoCentavos}).`] };
  }
  return {
    mudanca: {
      ...casa,
      parceladoCentavos,
      parcelaCentavos: parcelaDoParcelamento(parceladoCentavos),
      dividaOriginalCentavos: mes.dividaOriginalCentavos + preco,
    },
  };
}
