// Roteiro provisório do ano 1 (dificuldade normal), lido pela partida do
// núcleo até o conteúdo 5 trazer o de verdade: a tarefa de cada semana, a meta
// da vez e a oferta de cada mês, do anexo da decisão 004
// (docs/decisoes/004_anexos/roteiro_ano1.csv), e os três pratos e a ida ao
// Mercadão, com os preços do rascunho (seção B). O preço das metas vem de
// bens.json quando o bem existe lá. Dinheiro em centavos inteiros. Puro.
import { nivelDoBem } from "./precos.js";

/** Preço do nível de um bem; sem o bem no catálogo, o provisório dado (com a origem no comentário). */
const doCatalogo = (bem, nivel, provisorio = null) => nivelDoBem(bem, nivel)?.precoCentavos ?? provisorio;

const TAREFAS = Object.freeze(["Compras do mês", "Cortar a grama de casa", "Cozinhar junto", "Arrumar a casa"]);

const METAS = {
  // Temperos na janela ainda não está em bens.json (conteúdo 5): R$ 180 do roteiro.
  temperos: { nome: "Vasinhos de temperos", icone: "folha", precoCentavos: doCatalogo("temperos_na_janela", 1, 18000) },
  cortador: { nome: "Cortador de grama", icone: "folha", precoCentavos: doCatalogo("cortador_de_grama", 1) },
  // A cerca da frente: 8 m de cerca reta e pintada (preço por metro).
  cerca: { nome: "Cerca da frente", icone: "casa", precoCentavos: 8 * doCatalogo("cerca", 2) },
  mesa: { nome: "Mesa com 4 cadeiras", icone: "casa", precoCentavos: doCatalogo("mesa", 2) },
  cofrinho: { nome: "Cofrinho de R$ 300", icone: "reserva", precoCentavos: 30000 },
  colchao: { nome: "Colchão novo", icone: "casa", precoCentavos: doCatalogo("cama", 2) },
  caminho: { nome: "Caminho de cimento", icone: "casa", precoCentavos: doCatalogo("caminho", 2) },
  tanquinho: { nome: "Tanquinho", icone: "casa", precoCentavos: doCatalogo("maquina_de_lavar", 1) },
  // Entrada do acordo do terreno com o vizinho (decisão 004, seção J).
  terreno: { nome: "Entrada do terreno", icone: "casa", precoCentavos: 450000 },
};

/**
 * Ofertas do mês (no máximo uma, só no rancho). `efeitoCentavos` é o que a
 * oferta levada muda no rancho: a boa abate (o pacote maior sai mais barato
 * que o mesmo produto da lista), a ruim soma (o que não estava na lista).
 */
const OFERTAS = {
  feijao_fardo: { id: "feijao_fardo", produto: "Fardo de feijão, 10 kg", boa: true, precoCentavos: 7040, hojePorKgCentavos: 704, normalPorKgCentavos: 880, selo: "20% mais barato", dura: "Dura meses no armário", efeitoCentavos: -1760, retorno: "Boa compra: o feijão do fardo sai mais barato que o da lista." },
  pizza_l3p2: { id: "pizza_l3p2", produto: "Pizza congelada, leve 3 pague 2", boa: false, precoCentavos: 5380, hojePorKgCentavos: 3587, normalPorKgCentavos: 3587, selo: "Leve 3, pague 2", dura: "Fica no congelador", efeitoCentavos: 5380, retorno: "A pizza não estava na lista: o rancho ficou mais caro." },
  arroz_20: { id: "arroz_20", produto: "Arroz, 20 kg", boa: true, precoCentavos: 9600, hojePorKgCentavos: 480, normalPorKgCentavos: 560, selo: "14% mais barato", dura: "Dura meses no armário", efeitoCentavos: -1600, retorno: "Boa compra: o arroz do pacote grande sai mais barato." },
  tomate_3kg: { id: "tomate_3kg", produto: "Tomate, 3 kg", boa: false, precoCentavos: 1890, hojePorKgCentavos: 630, normalPorKgCentavos: 790, selo: "20% mais barato", dura: "Estraga em uma semana", efeitoCentavos: 1100, retorno: "A família come menos de 1 kg por semana: o resto estragou." },
  arroz_familia: { id: "arroz_familia", produto: "Arroz, pacote família 10 kg", boa: false, precoCentavos: 6290, hojePorKgCentavos: 629, normalPorKgCentavos: 560, selo: "Pacote família", dura: "Dura meses no armário", efeitoCentavos: 690, retorno: "O pacote grande saiu mais caro por quilo que o de 5 kg." },
  cafe_de_por: { id: "cafe_de_por", produto: "Café, 500 g", boa: false, precoCentavos: 1890, hojePorKgCentavos: 3780, normalPorKgCentavos: 3780, selo: "De R$ 24,90 por R$ 18,90", dura: "Dura um mês", efeitoCentavos: 0, retorno: "O \"por\" era o preço de sempre: nada mudou." },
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

export const ROTEIRO_DO_ANO_1 = congelar({
  pratos: [
    { id: "simples", nome: "Prato simples", conteudo: "Arroz, feijão e ovo.", motivo: "Saúde média: falta verdura. Gasta energia para cozinhar.", precoSemanaCentavos: 25900, saude: 2, energia: 2 },
    { id: "colorido", nome: "Prato colorido", conteudo: "Arroz, feijão, salada e fruta.", motivo: "Mais saúde: tem verdura e fruta. Gasta mais energia: cozinhar e ir à feira.", precoSemanaCentavos: 31300, saude: 3, energia: 3 },
    { id: "pratica", nome: "Comida prática", conteudo: "Congelados e lanches.", motivo: "Menos saúde: são ultraprocessados. Não gasta energia para cozinhar.", precoSemanaCentavos: 28200, saude: 1, energia: 0 },
  ],
  // Com carro: uns 15 km de combustível e 10 de energia (decisão 004, seção A).
  idaAoMercadao: { nome: "Ida ao Mercadão", custoCentavos: 900, energia: 10 },
  meses: MESES.map(([meta, oferta], i) => ({
    mes: i + 1,
    meta: { ...METAS[meta] },
    oferta: oferta ? { ...OFERTAS[oferta] } : null,
    // No mês 8 (o do tanquinho), a tarefa da semana 3 é lavar a roupa.
    tarefas: i + 1 === 8 ? TAREFAS.map((t, s) => (s === 2 ? "Lavar a roupa" : t)) : [...TAREFAS],
  })),
});
