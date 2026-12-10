// Catálogo de necessidades da compra em cartões: o que pode cair na lista e os
// três cartões de cada item (produto do conteúdo e quantidade na unidade de
// venda, perto do que a família de três pessoas usa num período de compras).
// O cartão em destaque é o mais chamativo (quase sempre o ultraprocessado; na
// limpeza, o mais caro): é nele que caem as promoções-armadilha. `estocavel`
// marca o que não estraga (a sobra do "leve 3 pague 2" vira estoque) e
// `textoNatural`, quando existe, diz o papel do cartão menos processado.
// Escolhas e motivos no plano da etapa 1.
// JavaScript puro: roda no navegador e nos testes, sem DOM.

/**
 * Nível de processamento para comparar cartões: in natura, ingrediente culinário
 * e produto de limpeza (que não entra na conta da saúde) ficam no nível 0.
 */
export const NIVEL_DE_PROCESSAMENTO = Object.freeze({
  in_natura: 0,
  ingrediente_culinario: 0,
  nao_alimento: 0,
  processado: 1,
  ultraprocessado: 2,
});

/** Nível de um cartão (0 é o menos processado). */
export const nivelDe = (cartao) => NIVEL_DE_PROCESSAMENTO[cartao.grupoNova];

const necessidade = (id, nome, tipo, cartoes, destaque, { estocavel = false, textoNatural = null } = {}) =>
  Object.freeze({
    id,
    nome,
    tipo,
    estocavel,
    textoNatural,
    cartoes: Object.freeze(cartoes.map(([produto, quantidade]) => Object.freeze({ produto, quantidade }))),
    destaque,
  });

export const NECESSIDADES = Object.freeze([
  necessidade("base_do_prato", "Arroz ou massa", "comida", [["arroz_branco", 2], ["macarrao", 8], ["macarrao_instantaneo", 20]], "macarrao_instantaneo", { estocavel: true }),
  necessidade("proteina", "Proteína da semana", "comida", [["coxa_de_frango", 4], ["ovos", 4], ["salsicha", 6]], "salsicha"),
  necessidade("sobremesa", "Sobremesa", "comida", [["banana", 8], ["doce_de_leite", 3], ["chocolate", 6]], "chocolate"),
  necessidade("lanche_da_escola", "Lanche da escola", "comida", [["maca", 3], ["pao_caseiro_de_milho", 2], ["biscoito_recheado", 6]], "biscoito_recheado"),
  necessidade("bebida", "Bebida da mesa", "comida", [["laranja", 6], ["refresco_em_po", 20], ["refrigerante", 4]], "refrigerante"),
  necessidade("cafe_da_crianca", "Café da manhã da criança", "comida", [["leite", 6], ["achocolatado", 4], ["iogurte", 16]], "achocolatado"),
  necessidade("passar_no_pao", "Para passar no pão", "comida", [["manteiga", 2], ["doce_de_leite", 2], ["margarina", 3]], "margarina"),
  necessidade("tempero", "Tempero", "comida", [["alho", 2], ["caldo_em_tablete", 4], ["tempero_pronto", 4]], "tempero_pronto", { textoNatural: "tempero natural" }),
  necessidade("legumes", "Legumes", "comida", [["cenoura", 3], ["abobora", 3], ["milho_em_conserva", 4]], "milho_em_conserva"),
  necessidade("jantar_corrido", "Jantar de dia corrido", "comida", [["ovos", 2], ["sardinha", 3], ["pizza_congelada", 1]], "pizza_congelada"),
  necessidade("limpeza", "Limpeza da casa", "limpeza", [["agua_sanitaria", 2], ["detergente", 4], ["sabao_liquido", 1]], "sabao_liquido", { estocavel: true }),
]);
