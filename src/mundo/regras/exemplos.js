// Dados de exemplo fixos da etapa 1 (as regras de verdade entram na etapa 2,
// ligadas ao núcleo). Dinheiro em centavos inteiros. Puro.

export const MEDIDORES_INICIAIS = Object.freeze({
  dinheiro: 324000,
  saude: 72,
  energia: 80,
  bemEstar: 65,
  reserva: 30000,
});

export const INICIO = Object.freeze({ mes: 1, semana: 2 });
export const SEMANAS_POR_MES = 4;

/**
 * Melhorias por objeto: o nome de cada nível (1 a 3), o preço de exemplo de
 * cada alvo para chegar ao nível 2 e ao 3, e o texto do balão em cada nível.
 */
export const MELHORIAS = Object.freeze({
  geladeira: {
    niveis: ["Velha", "Nova", "Duplex com água gelada"],
    precos: { 2: 249900, 3: 389900 },
    textos: ["Geladeira velha. Gasta mais energia e estraga comida.", "Geladeira nova: gasta menos e guarda bem a comida.", "A melhor da casa: grande e econômica."],
  },
  fogao: {
    niveis: ["Fogareiro de 2 bocas", "Fogão com forno", "Fogão de 5 bocas"],
    precos: { 2: 89900, 3: 159900 },
    textos: ["Dá para cozinhar, mas sem forno o cardápio fica curto.", "Com forno, a comida de casa rende mais.", "Cozinha completa para a semana toda."],
  },
  mesa: {
    niveis: ["Mesinha com 2 bancos", "Mesa com 4 cadeiras", "Mesa de madeira maciça"],
    precos: { 2: 65000, 3: 120000 },
    textos: ["Não cabe a família toda. Comer junto faz bem.", "Agora todo mundo come junto.", "Mesa bonita para receber visitas."],
  },
  cama: {
    niveis: ["Colchão velho", "Cama com colchão novo", "Cama com cabeceira"],
    precos: { 2: 85000, 3: 160000 },
    textos: ["O colchão está afundado. Dormir mal tira energia.", "Noites melhores, mais energia na semana.", "Descanso de verdade."],
  },
  sofa: {
    niveis: ["Sofá gasto", "Sofá novo", "Sofá com almofadas"],
    precos: { 2: 120000, 3: 220000 },
    textos: ["Rasgado e com mola solta.", "Confortável para a noite de filme.", "O canto preferido da casa."],
  },
  porta: {
    niveis: ["Gasta", "Pintada", "Nova com visor"],
    precos: { 2: 45000, 3: 90000 },
    textos: ["A porta emperra e deixa entrar vento.", "Pintada e fechando bem.", "Porta nova, segura e bonita."],
  },
  janelas: {
    niveis: ["Madeira gasta", "Pintada", "Com floreira"],
    precos: { 2: 35000, 3: 70000 },
    textos: ["A madeira está descascando.", "Pintadas e vedando bem.", "Com floreira e acabamento novo."],
  },
  "parede-interna": {
    niveis: ["Creme gasto", "Branco", "Azul claro"],
    precos: { 2: 60000, 3: 90000 },
    textos: ["Paredes manchadas e com a pintura gasta.", "Pintura nova e clara.", "Cor nova, casa com cara de lar."],
  },
  piso: {
    niveis: ["Cimento", "Madeira clara", "Taco de madeira"],
    precos: { 2: 150000, 3: 250000 },
    textos: ["Cimento frio e rachado.", "Piso novo, fácil de limpar.", "Taco de madeira, quente e bonito."],
  },
  cerca: {
    niveis: ["Tábuas tortas", "Reta e pintada", "Acabamento fino"],
    precos: { 2: 1200, 3: 2500 },
    textos: ["Tábuas tortas e com a cor gasta.", "Cerca reta e pintada de branco.", "Cerca caprichada, com acabamento fino."],
  },
});

/** Balões dos objetos sem nível: título, texto e escolhas (até três). */
export const BALOES = Object.freeze({
  portao: { titulo: "Sair de casa", texto: "Para onde a família vai esta semana?", escolhas: ["Mercado", "Feira", "Trabalho extra"] },
  carro: { titulo: "Carro", texto: "Carro antigo. A revisão está atrasada.", escolhas: ["Fazer revisão (R$ 320)", "Fechar"] },
  "placa-a-venda": {
    titulo: "Terreno à venda",
    texto: "O terreno ao lado está à venda. A compra chega numa próxima versão do jogo.",
    // A placa do n1 marca a expansão da direita; a do n2, a dos fundos.
    textoPorTerreno: { 2: "O terreno nos fundos está à venda. A compra chega numa próxima versão do jogo." },
    escolhas: ["Fechar"],
  },
  grama: { titulo: "Grama alta", texto: "O quintal está cheio de tufos de grama alta.", escolhas: ["Cortar a grama no sábado", "Fechar"] },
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

export const BALANCO = Object.freeze({
  linhas: Object.freeze([
    Object.freeze({ rotulo: "Salário", valor: 300000 }),
    Object.freeze({ rotulo: "Contas fixas", valor: -159500 }),
    Object.freeze({ rotulo: "Comida", valor: -64000 }),
    Object.freeze({ rotulo: "Imprevistos", valor: -65000 }),
  ]),
  sobra: 11500,
  medidores: Object.freeze([
    Object.freeze({ id: "saude", rotulo: "Saúde", valor: 72, variacao: 2 }),
    Object.freeze({ id: "bemEstar", rotulo: "Bem-estar", valor: 62, variacao: -3 }),
    Object.freeze({ id: "reserva", rotulo: "Reserva", valor: 30000, variacao: 0, dinheiro: true }),
  ]),
  frase: "O conserto do carro comeu quase toda a sobra. Com uma reserva maior, o mês teria fechado tranquilo.",
});
