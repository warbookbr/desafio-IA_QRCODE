// Roteiro pequeno para os testes da partida: os pratos e a ida do rascunho da
// decisão 004 e dois meses (o 1 com uma oferta boa e o 2 com uma ruim).
const tarefas = ["Compras do mês", "Cortar a grama", "Cozinhar junto", "Arrumar a casa"];

export const ROTEIRO_DE_TESTE = Object.freeze({
  pratos: [
    { id: "simples", nome: "Prato simples", precoSemanaCentavos: 25900, saude: 2, energia: 2 },
    { id: "colorido", nome: "Prato colorido", precoSemanaCentavos: 31300, saude: 3, energia: 3 },
    { id: "pratica", nome: "Comida prática", precoSemanaCentavos: 28200, saude: 1, energia: 0 },
  ],
  idaAoMercadao: { nome: "Ida ao Mercadão", custoCentavos: 900, energia: 10 },
  meses: [
    {
      mes: 1,
      meta: { nome: "Vasinhos de temperos", icone: "horta", precoCentavos: 18000 },
      tarefas,
      oferta: { id: "feijao_fardo", produto: "Fardo de feijão", boa: true, efeitoCentavos: -1200, retorno: "Boa compra." },
    },
    {
      mes: 2,
      meta: { nome: "Cortador de grama", icone: "grama", precoCentavos: 45000 },
      tarefas,
      oferta: { id: "pizza_l3p2", produto: "Pizza congelada", boa: false, efeitoCentavos: 3000, retorno: "Não compensou." },
    },
  ],
});
