// Textos da tela da compra em cartões: o que cada cartão mostra (o que se paga
// de fato pela lista, quanto leva, por kg ou litro), o nome curto que o leitor
// de tela ouve e a descrição com os detalhes; no fim, as estrelas e o motivo de
// cada uma, com os números das regras. Tudo congelado. JavaScript puro.
import { formatarReais, textoPagaLeva } from "./explicacoes.js";
import { precoPorMedida } from "./medida.js";
import { PORCENTO_MAXIMO_ULTRAPROCESSADOS } from "./partida.js";

export const MAXIMO_DE_ESTRELAS = 3;

function textoDaPromocao(promocao) {
  if (!promocao) return null;
  return promocao.tipo === "leve3pague2" ? "Leve 3 pague 2" : `${promocao.porcentagem}% de desconto`;
}

/**
 * Textos de um cartão. `pelaLista` é o que o jogador paga no caixa para levar o
 * que a lista pede (no leve 3 pague 2, com as unidades a mais), e o cartão o
 * mostra em duas partes: `pago` (o valor do caixa) e `aMais` (o que leva além da
 * lista, ou null); nenhum valor
 * rateado aparece. `nomeAcessivel` é curto (nome, pela lista, promoção); os
 * detalhes vão em `descricao` (aria-describedby).
 */
export function rotulosDoCartao(cartao) {
  const medida = precoPorMedida(cartao);
  const aMais = cartao.quantidadeLevada === cartao.quantidade ? null : `e leva ${cartao.quantidadeLevada} (a lista pede ${cartao.quantidade})`;
  const rotulos = {
    nome: cartao.nome,
    destaque: cartao.destaque ? "Destaque da loja" : null,
    promocao: textoDaPromocao(cartao.promocao),
    leva: `Leva ${cartao.quantidadeLevada} × ${cartao.embalagem}`,
    pago: formatarReais(cartao.custoCentavos),
    aMais,
    pelaLista: `Você paga ${textoPagaLeva(cartao, "leva", "pede")}`,
    antes: cartao.promocao?.tipo === "desconto" ? `Sem desconto, ${formatarReais(cartao.custoDaListaCentavos)}` : null,
    porMedida: medida ? `${formatarReais(medida.centavos)} por ${medida.unidade}` : null,
  };
  return Object.freeze({
    ...rotulos,
    nomeAcessivel: [rotulos.nome, rotulos.pelaLista, rotulos.promocao].filter(Boolean).join(". "),
    descricao: [rotulos.destaque, rotulos.leva, rotulos.antes, rotulos.porMedida].filter(Boolean).join(". "),
  });
}

/** Estrelas em palavras, para o leitor de tela. */
export function rotuloDasEstrelas(estrelas) {
  return `${estrelas} de ${MAXIMO_DE_ESTRELAS} estrelas`;
}

function textoDaLista(avaliacao, totalDeItens) {
  const faltaram = totalDeItens - avaliacao.itensComprados;
  return faltaram === 0 ? `Lista completa: os ${totalDeItens} itens foram comprados.` : `Lista completa: ficaram de fora ${faltaram} de ${totalDeItens} itens.`;
}

function textoDoOrcamento({ criterios, gastoCentavos, orcamentoCentavos, estouroCentavos }) {
  const de = formatarReais(orcamentoCentavos);
  if (estouroCentavos > 0) return `Dentro do orçamento: passou ${formatarReais(estouroCentavos)} de ${de}.`;
  const sobra = formatarReais(orcamentoCentavos - gastoCentavos);
  if (!criterios.listaCompleta) return `Dentro do orçamento: sobraram ${sobra}, mas esta estrela vem com a lista completa.`;
  return `Dentro do orçamento: sobraram ${sobra} de ${de}.`;
}

function textoDoUltraprocessado({ criterios, gastoComidaCentavos, gastoUltraprocessadoCentavos, parteUltraprocessado }) {
  if (gastoComidaCentavos === 0) return "Pouco ultraprocessado: nenhuma comida na compra; esta estrela vem com comida no carrinho.";
  const conta = `${formatarReais(gastoUltraprocessadoCentavos)} de ${formatarReais(gastoComidaCentavos)} em comida (${Math.round(parteUltraprocessado * 100)}%)`;
  const limite = `${PORCENTO_MAXIMO_ULTRAPROCESSADOS}%`;
  return criterios.poucoUltraprocessado ? `Pouco ultraprocessado: ${conta}, dentro do limite de ${limite}.` : `Pouco ultraprocessado: ${conta}; a estrela vem com até ${limite}.`;
}

/** Textos do fim: estrelas, o motivo de cada uma com os números e a saúde da compra. */
export function rotulosDoFim(avaliacao, totalDeItens) {
  const { criterios, variacaoSaude } = avaliacao;
  const linha = (texto, ganhou) => Object.freeze({ texto, ganhou: Boolean(ganhou) });
  return Object.freeze({
    estrelas: rotuloDasEstrelas(avaliacao.estrelas),
    criterios: Object.freeze([
      linha(textoDaLista(avaliacao, totalDeItens), criterios.listaCompleta),
      linha(textoDoOrcamento(avaliacao), criterios.dentroDoOrcamento),
      linha(textoDoUltraprocessado(avaliacao), criterios.poucoUltraprocessado),
    ]),
    saude: `Saúde da compra: ${variacaoSaude > 0 ? "+" : ""}${variacaoSaude} (vai de -10 a +10).`,
  });
}
