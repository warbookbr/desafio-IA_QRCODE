// Textos da tela da compra em cartões: o que cada cartão mostra (e o nome que o
// leitor de tela ouve), as estrelas e o que valeu cada uma. JavaScript puro.
import { formatarReais } from "./explicacoes.js";

export const MAXIMO_DE_ESTRELAS = 3;

function textoDaPromocao(promocao) {
  if (!promocao) return null;
  return promocao.tipo === "leve3pague2" ? "Leve 3 pague 2" : `${promocao.porcentagem}% de desconto`;
}

/** Textos de um cartão: nome, quanto leva, preço no caixa, promoção, por unidade, pela lista e o nome acessível. */
export function rotulosDoCartao(cartao) {
  const rotulos = {
    nome: cartao.nome,
    destaque: cartao.destaque ? "Destaque da loja" : null,
    promocao: textoDaPromocao(cartao.promocao),
    leva: `Leva ${cartao.quantidadeLevada} × ${cartao.embalagem}`,
    preco: `Paga ${formatarReais(cartao.custoCentavos)}`,
    porUnidade: `${formatarReais(cartao.precoPorUnidadeLevadaCentavos)} por unidade`,
    pelaLista: `Só a lista (${cartao.quantidade}): ${formatarReais(cartao.custoPelaListaCentavos)}`,
  };
  const partes = [rotulos.nome, rotulos.destaque, rotulos.promocao, rotulos.leva, rotulos.preco, rotulos.porUnidade, rotulos.pelaLista];
  return Object.freeze({ ...rotulos, nomeAcessivel: partes.filter(Boolean).join(". ") });
}

/** Estrelas em palavras, para o leitor de tela. */
export function rotuloDasEstrelas(estrelas) {
  return `${estrelas} de ${MAXIMO_DE_ESTRELAS} estrelas`;
}

const TEXTO_DO_CRITERIO = Object.freeze({
  listaCompleta: "Lista completa",
  dentroDoOrcamento: "Dentro do orçamento",
  poucoUltraprocessado: "Pouco ultraprocessado",
});

/** O que valeu cada estrela: [{ texto, ganhou }], na ordem das regras. */
export function rotulosDosCriterios(criterios) {
  return Object.freeze(Object.entries(TEXTO_DO_CRITERIO).map(([chave, texto]) => Object.freeze({ texto, ganhou: Boolean(criterios[chave]) })));
}
