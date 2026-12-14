// Roteiro provisório do ano 1 (dificuldade normal), lido pela partida do
// núcleo até o conteúdo 5 trazer o de verdade: a tarefa de cada semana, a meta
// da vez e a oferta de cada mês, do anexo da decisão 004
// (docs/decisoes/004_anexos/roteiro_ano1.csv), e os três pratos e a ida ao
// Mercadão, com os preços do rascunho (seção B). O preço das metas vem de
// bens.json quando o bem existe lá. A tabela de melhorias (o preço de cada
// nível por peça e o nome com gênero, "Sofá novo") vem dos objetos do mundo e
// de bens.json. Dinheiro em centavos inteiros. Puro.
import { MELHORIAS } from "./exemplos.js";
import { OBJETOS } from "./objetos.js";
import { nivelDoBem, precoDoNivel } from "./precos.js";

/**
 * Versão do roteiro: entra no save. Troque quando um preço, um prato, uma
 * oferta ou a tabela de melhorias mudar, para um save antigo não refazer outra partida.
 */
export const VERSAO_DO_ROTEIRO = "ano1-provisorio-2";

/** Preço do nível de um bem; sem o bem no catálogo, o provisório dado (com a origem no comentário). Sem os dois, é erro. */
function doCatalogo(bem, nivel, provisorio = null) {
  const preco = nivelDoBem(bem, nivel)?.precoCentavos ?? provisorio;
  if (!Number.isSafeInteger(preco) || preco < 1) throw new Error(`Roteiro: ${bem} nível ${nivel} não tem preço em bens.json.`);
  return preco;
}

const TAREFAS = Object.freeze(["Compras do mês", "Cortar a grama de casa", "Cozinhar junto", "Arrumar a casa"]);

const METAS = {
  // Temperos na janela ainda não está em bens.json (conteúdo 5): R$ 180 do roteiro.
  temperos: { nome: "Vasinhos de temperos", icone: "folha", precoCentavos: doCatalogo("temperos_na_janela", 1, 18000) },
  cortador: { nome: "Cortador de grama", icone: "folha", precoCentavos: doCatalogo("cortador_de_grama", 1) },
  // A cerca da frente: 8 m de cerca reta e pintada (preço por metro).
  // Cumprida quando os módulos da frente chegam ao nível 2 (revisão do PR #45, achado 2).
  cerca: { nome: "Cerca da frente", icone: "casa", precoCentavos: 8 * doCatalogo("cerca", 2), cumpridaCom: { prefixo: "cerca-frente-", nivel: 2 } },
  mesa: { nome: "Mesa com 4 cadeiras", icone: "casa", precoCentavos: doCatalogo("mesa", 2) },
  cofrinho: { nome: "Cofrinho de R$ 300", icone: "reserva", precoCentavos: 30000 },
  colchao: { nome: "Colchão novo", icone: "casa", precoCentavos: doCatalogo("cama", 2) },
  caminho: { nome: "Caminho de cimento", icone: "casa", precoCentavos: doCatalogo("caminho", 2) },
  tanquinho: { nome: "Tanquinho", icone: "casa", precoCentavos: doCatalogo("maquina_de_lavar", 1) },
  // Entrada do acordo do terreno com o vizinho (decisão 004, seção J).
  terreno: { nome: "Entrada do terreno", icone: "casa", precoCentavos: 450000 },
};

/** Entrada do terreno ao lado (a meta "terreno"), para a placa À venda. */
export const ENTRADA_DO_TERRENO_CENTAVOS = METAS.terreno.precoCentavos;

/**
 * Ofertas do mês (no máximo uma, só no rancho). `efeitoCentavos` é o que a
 * oferta levada muda no rancho: a boa abate (o pacote maior sai mais barato
 * que o mesmo produto da lista), a ruim soma (o que não estava na lista).
 */
const OFERTAS = {
  feijao_fardo: { id: "feijao_fardo", produto: "Fardo de feijão, 10 kg", boa: true, precoCentavos: 7040, hojePorKgCentavos: 704, normalPorKgCentavos: 880, selo: "20% mais barato", dura: "Dura meses no armário", efeitoCentavos: -1760, retorno: "Boa compra: o feijão do fardo sai mais barato que o da lista.", retornoDeixar: "Era boa compra: o feijão do fardo sairia mais barato que o da lista." },
  // Leve 3, pague 2: o quilo de hoje é 2/3 do normal.
  pizza_l3p2: { id: "pizza_l3p2", produto: "Pizza congelada, leve 3 pague 2", boa: false, precoCentavos: 5380, hojePorKgCentavos: 2391, normalPorKgCentavos: 3587, selo: "Leve 3, pague 2", dura: "Fica no congelador", efeitoCentavos: 5380, retorno: "A pizza não estava na lista: o rancho ficou mais caro.", retornoDeixar: "A pizza não estava na lista: o rancho ficou como planejado." },
  arroz_20: { id: "arroz_20", produto: "Arroz, 20 kg", boa: true, precoCentavos: 9600, hojePorKgCentavos: 480, normalPorKgCentavos: 560, selo: "14% mais barato", dura: "Dura meses no armário", efeitoCentavos: -1600, retorno: "Boa compra: o arroz do pacote grande sai mais barato.", retornoDeixar: "Era boa compra: o arroz do pacote grande sairia mais barato." },
  tomate_3kg: { id: "tomate_3kg", produto: "Tomate, 3 kg", boa: false, precoCentavos: 1890, hojePorKgCentavos: 630, normalPorKgCentavos: 790, selo: "20% mais barato", dura: "Estraga em uma semana", efeitoCentavos: 1100, retorno: "A família come menos de 1 kg por semana: o resto estragou.", retornoDeixar: "A família come menos de 1 kg por semana: 3 kg estragariam." },
  arroz_familia: { id: "arroz_familia", produto: "Arroz, pacote família 10 kg", boa: false, precoCentavos: 6290, hojePorKgCentavos: 629, normalPorKgCentavos: 560, selo: "Pacote família", dura: "Dura meses no armário", efeitoCentavos: 690, retorno: "O pacote grande saiu mais caro por quilo que o de 5 kg.", retornoDeixar: "O pacote família sairia mais caro por quilo que o de 5 kg." },
  cafe_de_por: { id: "cafe_de_por", produto: "Café, 500 g", boa: false, precoCentavos: 1890, hojePorKgCentavos: 3780, normalPorKgCentavos: 3780, selo: "De R$ 24,90 por R$ 18,90", dura: "Dura um mês", efeitoCentavos: 0, retorno: "O \"por\" era o preço de sempre: o café custou o mesmo.", retornoDeixar: "O \"por\" era o preço de sempre: não era desconto." },
};

const MESES = [
  ["temperos", "feijao_fardo"],
  ["cortador", "pizza_l3p2"],
  ["cerca", null],
  ["mesa", "arroz_20"],
  ["cofrinho", "tomate_3kg"],
  ["colchao", null],
  ["caminho", "arroz_familia"],
  ["tanquinho", null],
  ["terreno", "cafe_de_por"],
  ["terreno", "feijao_fardo"],
  ["terreno", null],
  ["terreno", "pizza_l3p2"],
];

function congelar(valor) {
  if (valor !== null && typeof valor === "object") {
    for (const filho of Object.values(valor)) congelar(filho);
    Object.freeze(valor);
  }
  return valor;
}

/** O nome da melhoria no resumo, com o gênero da peça. */
const NOVO = {
  porta: "Porta nova",
  geladeira: "Geladeira nova",
  fogao: "Fogão novo",
  mesa: "Mesa nova",
  sofa: "Sofá novo",
  cama: "Cama nova",
  janelas: "Janelas novas",
  "parede-interna": "Paredes de dentro novas",
  piso: "Piso novo",
  cerca: "Cerca nova",
};
/** Objetos que só melhoram em conjunto (decisão 004, seção H). */
const SO_CONJUNTO = new Set(["janelas"]);

/** A tabela de melhorias da partida: por objeto, as peças, o nome e o preço de cada nível por peça. */
const MELHORIAS_DA_CASA = Object.fromEntries(
  OBJETOS.filter((o) => o.melhoravel && MELHORIAS[o.id]).map((o) => [
    o.id,
    {
      novo: NOVO[o.id],
      alvos: [...o.alvos],
      ...(SO_CONJUNTO.has(o.id) ? { soConjunto: true } : {}),
      precos: Object.fromEntries([2, 3].map((n) => [n, precoDoNivel(o.id, n)])),
    },
  ]),
);

/**
 * O micro-ondas (mundo 2a.3): a casa começa sem ele (nível 0) e a compra o põe
 * na bancada da cozinha (nível 1). O mesmo aparelho vale nos três níveis da
 * cozinha, por isso só há o nível 1. Preço de bens.json.
 */
export const MICRO_ONDAS = Object.freeze({ objeto: "micro-ondas", alvo: "movel-micro-ondas" });
MELHORIAS_DA_CASA[MICRO_ONDAS.objeto] = {
  novo: "Micro-ondas",
  alvos: [MICRO_ONDAS.alvo],
  nivelInicial: 0,
  nivelMaximo: 1,
  precos: { 1: doCatalogo("micro_ondas", 1) },
};

export const ROTEIRO_DO_ANO_1 = congelar({
  versao: VERSAO_DO_ROTEIRO,
  melhorias: MELHORIAS_DA_CASA,
  pratos: [
    { id: "simples", nome: "Prato simples", conteudo: "Arroz, feijão e ovo.", motivoSaude: "falta verdura", motivoEnergia: "cozinhar", precoSemanaCentavos: 25900, saude: 2, energia: 2 },
    { id: "colorido", nome: "Prato colorido", conteudo: "Arroz, feijão, salada e fruta.", motivoSaude: "tem verdura e fruta", motivoEnergia: "cozinhar e ir à feira", precoSemanaCentavos: 31300, saude: 3, energia: 3 },
    { id: "pratica", nome: "Comida prática", conteudo: "Congelados e lanches.", motivoSaude: "ultraprocessados", motivoEnergia: "já vem pronta", precoSemanaCentavos: 28200, saude: 1, energia: 0 },
  ],
  // Com carro: uns 15 km de combustível e 10 de energia (decisão 004, seção A).
  idaAoMercadao: { nome: "Ida ao Mercadão", custoCentavos: 900, energia: 10 },
  // Tarefa provisória (mundo 2a.2): um botão no balão da grama, até o minijogo de cortar a grama.
  cortarGrama: { nome: "Cortar a grama", energia: 8, bemEstar: 3 },
  meses: MESES.map(([meta, oferta], i) => ({
    mes: i + 1,
    meta: { ...METAS[meta] },
    oferta: oferta ? { ...OFERTAS[oferta] } : null,
    // No mês 8 (o do tanquinho), a tarefa da semana 3 é lavar a roupa.
    tarefas: i + 1 === 8 ? TAREFAS.map((t, s) => (s === 2 ? "Lavar a roupa" : t)) : [...TAREFAS],
  })),
});
