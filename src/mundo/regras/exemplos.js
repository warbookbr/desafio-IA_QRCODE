// Textos dos balões e dados de exemplo que a partida ainda não traz (os
// eventos chegam na etapa 2b). Os números do jogo vêm da partida do núcleo e
// os nomes e preços dos níveis, de bens.json (precos.js). Puro.

/**
 * Melhorias por objeto: o texto do balão em cada nível (1 a 3). O nome e o
 * preço de cada nível vêm do catálogo (teste em roteiro.test.js).
 */
export const MELHORIAS = Object.freeze({
  geladeira: {
    textos: ["Geladeira velha. Gasta mais energia e estraga comida.", "Geladeira nova: gasta menos e guarda bem a comida.", "A melhor da casa: grande e econômica."],
  },
  fogao: {
    textos: ["Dá para cozinhar, mas sem forno o cardápio fica curto.", "Com forno, a comida de casa rende mais.", "Cozinha completa para a semana toda."],
  },
  mesa: {
    textos: ["Não cabe a família toda. Comer junto faz bem.", "Agora todo mundo come junto.", "Mesa bonita para receber visitas."],
  },
  cama: {
    textos: ["O colchão está afundado. Dormir mal tira energia.", "Noites melhores, mais energia na semana.", "Descanso de verdade."],
  },
  sofa: {
    textos: ["Rasgado e com mola solta.", "Confortável para a noite de filme.", "O canto preferido da casa."],
  },
  porta: {
    textos: ["A porta emperra e deixa entrar vento.", "Pintada e fechando bem.", "Porta nova, segura e bonita."],
  },
  janelas: {
    textos: ["A madeira está descascando.", "Pintadas e vedando bem.", "Com floreira e acabamento novo."],
  },
  "parede-interna": {
    textos: ["Paredes manchadas e com a pintura gasta.", "Pintura nova e clara.", "Cor nova, casa com cara de lar."],
  },
  piso: {
    textos: ["Cimento frio e rachado.", "Piso novo, fácil de limpar.", "Taco de madeira, quente e bonito."],
  },
  cerca: {
    textos: ["Tábuas tortas e com a cor gasta.", "Cerca reta e pintada de branco.", "Cerca caprichada, com acabamento fino."],
  },
});

/** Balões dos objetos sem nível: título, texto e escolhas (até três). */
export const BALOES = Object.freeze({
  portao: { titulo: "Sair de casa", texto: "As compras do mês são no Mercadão: uma ida com a lista, no começo do mês.", escolhas: ["Ir ao Mercadão", "Fechar"] },
  carro: { titulo: "Carro", texto: "Carro antigo. A revisão está atrasada.", escolhas: ["Fazer revisão (R$ 320)", "Fechar"] },
  "placa-a-venda": {
    titulo: "Terreno à venda",
    texto: "O terreno ao lado está à venda. A compra chega numa próxima versão do jogo.",
    // A placa do n1 marca a expansão da direita; a do n2, a dos fundos.
    textoPorTerreno: { 2: "O terreno nos fundos está à venda. A compra chega numa próxima versão do jogo." },
    escolhas: ["Fechar"],
  },
  // O custo e o ganho são os de ROTEIRO_DO_ANO_1.cortarGrama (conferido em tela.test.js).
  grama: { titulo: "Grama alta", texto: "O quintal está cheio de grama alta. Cortar gasta 8 de energia e dá até 3 de bem-estar, uma vez por semana.", escolhas: ["Cortar a grama", "Fechar"] },
});

/** Texto do balão de um objeto sem nível no terreno dado (padrão: o n1). */
export function textoDoBalao(objetoId, terreno = 1) {
  const balao = BALOES[objetoId];
  return balao?.textoPorTerreno?.[terreno] ?? balao?.texto ?? null;
}

export const LEMBRETES = Object.freeze([
  Object.freeze({ id: "geladeira-barulho", objeto: "geladeira", texto: "A geladeira está fazendo barulho", detalhe: "Consertar agora custa pouco; se esperar, pode estragar." }),
]);

export const URGENTE = Object.freeze({
  id: "carro-quebrou",
  titulo: "O carro quebrou",
  texto: "O carro não liga, e amanhã tem trabalho. Como você vai?",
  escolhas: Object.freeze([
    Object.freeze({ texto: "Levar ao mecânico", detalhe: "R$ 650 agora; ônibus R$ 45 até o carro voltar na semana seguinte", trabalho: "Vai de ônibus esta semana e volta de carro na próxima.", custo: 69500 }),
    Object.freeze({ texto: "Mecânico mais barato", detalhe: "R$ 350; pode quebrar de novo", trabalho: "Vai de ônibus esta semana (R$ 45) e volta de carro na próxima.", custo: 39500 }),
    Object.freeze({ texto: "Deixar parado e ir de ônibus", detalhe: "R$ 180 por mês e energia −10 por mês até consertar", trabalho: "Vai de ônibus todo dia até consertar o carro.", custo: 18000, energia: -10 }),
  ]),
});
