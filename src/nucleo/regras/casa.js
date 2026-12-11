// A casa em regras puras: as vantagens das melhorias (com os tetos), a
// conferência das melhorias, a compra à vista ou parcelada no cartão, os
// planos de parcelamento de cada compra e o custo do parcelamento. Valores em
// valores_da_casa.js; quem segue a linha do mês é mes.js. Plano da etapa 4 do núcleo.
import { jurosDoParcelado, parcelaDoParcelamento, percentual } from "./consequencias.js";
import { limiteDisponivelCentavos } from "./dificuldade.js";
import { emReais } from "./dinheiro.js";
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
 * Plano de parcelamento de uma compra no cartão: cada compra parcelada tem o
 * seu, separado dos outros e do parcelamento da fatura, com 12 parcelas e o
 * teto de encargos da Lei 14.690/2023 contado só sobre o preço dela.
 */
export function novoPlano(id, precoCentavos) {
  return {
    id,
    precoCentavos,
    saldoCentavos: precoCentavos,
    parcelaCentavos: parcelaDoParcelamento(precoCentavos),
    parcelasRestantes: VALORES_DAS_CONSEQUENCIAS.parcelasDoParcelamento.valor,
    encargosCentavos: 0,
  };
}

/**
 * Um mês de um plano, com `disponivelCentavos` para pagar: juros do
 * parcelado sobre o saldo (para cima, até o teto de 100% do preço), e a
 * parcela do mês, que é a fixa ou, na última, tudo o que resta (a última
 * absorve o arredondamento: são sempre 12 parcelas). O que o disponível não
 * cobre sai do plano como `naoPagaCentavos` (mes.js leva ao parcelamento da
 * fatura). Devolve o plano seguinte, ou null quando ele acaba.
 */
export function cobrarPlano(plano, disponivelCentavos) {
  const jurosCentavos = Math.min(jurosDoParcelado(plano.saldoCentavos), plano.precoCentavos - plano.encargosCentavos);
  const devido = plano.saldoCentavos + jurosCentavos;
  const devidaCentavos = plano.parcelasRestantes === 1 ? devido : Math.min(plano.parcelaCentavos, devido);
  const pagaCentavos = Math.min(devidaCentavos, Math.max(0, disponivelCentavos));
  const restante = devido - devidaCentavos;
  const seguinte =
    restante === 0
      ? null
      : { ...plano, saldoCentavos: restante, parcelasRestantes: plano.parcelasRestantes - 1, encargosCentavos: plano.encargosCentavos + jurosCentavos };
  return { jurosCentavos, devidaCentavos, pagaCentavos, naoPagaCentavos: devidaCentavos - pagaCentavos, plano: seguinte };
}

/**
 * As parcelas das melhorias no começo do mês, plano a plano, na ordem das
 * compras, com o que há de saldo: `{ planos, jurosCentavos, pagasCentavos,
 * naoPagasCentavos, lancamentos }`, um lançamento `cartao` por parcela paga.
 */
export function cobrarParcelasDaCasa(planos, disponivelCentavos, catalogo = CATALOGO_DA_CASA) {
  const total = VALORES_DAS_CONSEQUENCIAS.parcelasDoParcelamento.valor;
  const taxa = percentual(VALORES_DAS_CONSEQUENCIAS.jurosParcelado.pontosBase);
  let disponivel = disponivelCentavos;
  const resultado = { planos: [], jurosCentavos: 0, pagasCentavos: 0, naoPagasCentavos: 0, lancamentos: [] };
  for (const plano of planos) {
    const mes = cobrarPlano(plano, disponivel);
    disponivel -= mes.pagaCentavos;
    resultado.jurosCentavos += mes.jurosCentavos;
    resultado.pagasCentavos += mes.pagaCentavos;
    resultado.naoPagasCentavos += mes.naoPagaCentavos;
    if (mes.plano) resultado.planos.push(mes.plano);
    if (mes.pagaCentavos > 0) {
      const nome = melhoriaPeloId(plano.id, catalogo).nome;
      const numero = total - plano.parcelasRestantes + 1;
      resultado.lancamentos.push({ tipo: "cartao", descricao: `Parcela ${numero} de ${total}: ${nome} (cartão, ${taxa} ao mês)`, valorCentavos: -mes.pagaCentavos });
    }
  }
  return resultado;
}

/** Erros dos planos de parcelamento do início: melhoria fora da casa, repetida ou incoerente. */
export function errosDosParcelamentos(planos, melhorias) {
  const erros = [];
  const vistos = new Set();
  planos.forEach((plano, indice) => {
    const onde = `parcelamentosDaCasa[${indice}]`;
    if (!melhorias.includes(plano.id)) erros.push(`${onde}: "${plano.id}" não está nas melhorias da casa.`);
    if (vistos.has(plano.id)) erros.push(`${onde}: "${plano.id}" tem mais de um plano.`);
    if (plano.encargosCentavos > plano.precoCentavos) erros.push(`${onde}: os encargos passam de 100% do preço.`);
    if (plano.saldoCentavos > plano.precoCentavos + plano.encargosCentavos) erros.push(`${onde}: o saldo passa do preço mais os encargos.`);
    vistos.add(plano.id);
  });
  return erros;
}

/**
 * Custo de parcelar um preço no cartão: joga o plano até o fim, pagando em
 * dia, e devolve a parcela fixa, o número de parcelas, a última, o total pago
 * e os juros (total menos o preço), em centavos inteiros. É o que o cartão cobra.
 */
export function custoDoParcelamento(precoCentavos) {
  let plano = novoPlano("custo", precoCentavos);
  const { parcelaCentavos } = plano;
  let parcelas = 0;
  let totalCentavos = 0;
  let ultimaParcelaCentavos = 0;
  while (plano) {
    const mes = cobrarPlano(plano, Number.MAX_SAFE_INTEGER);
    parcelas += 1;
    totalCentavos += mes.pagaCentavos;
    ultimaParcelaCentavos = mes.pagaCentavos;
    plano = mes.plano;
  }
  return { parcelaCentavos, parcelas, ultimaParcelaCentavos, totalCentavos, jurosCentavos: totalCentavos - precoCentavos };
}

/**
 * Compra de uma melhoria num mês: devolve `{ erros }` ou `{ mudanca }`, os
 * campos do mês que mudam. À vista sai do saldo e só vale se o saldo cobre o
 * preço NO MOMENTO DA COMPRA (a reserva não conta: retira-se antes); o que o
 * jogador gastar depois pode levar o mês ao vermelho, como qualquer gasto.
 * Parcelado abre um plano próprio de 12 parcelas, com juros a partir do mês
 * seguinte, sem mexer no saldo agora nem nos planos que já existem.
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
      return { erros: [`O saldo do mês (${mes.saldoCentavos}) não cobre o preço de ${melhoria.nome} (${preco}): à vista, só com o dinheiro do saldo agora (para usar a reserva, retire antes).`] };
    }
    return {
      mudanca: {
        ...casa,
        saldoCentavos: mes.saldoCentavos - preco,
        lancamentos: [...mes.lancamentos, { tipo: "melhoria", descricao: `Compra à vista: ${melhoria.nome}`, valorCentavos: -preco }],
      },
    };
  }
  // Parcelado: só o que cabe no limite do cartão que sobra (núcleo 5).
  const disponivel = limiteDisponivelCentavos(mes);
  if (preco > disponivel) {
    return {
      erros: [`${melhoria.nome} (${emReais(preco)}) passa do limite do cartão que sobra (${emReais(disponivel)} de ${emReais(mes.limiteCartaoCentavos)}): o que passa do limite não é comprado no cartão.`],
    };
  }
  return { mudanca: { ...casa, parcelamentosDaCasa: [...mes.parcelamentosDaCasa, novoPlano(id, preco)] } };
}
