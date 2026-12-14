// Roteiro pequeno para os testes da partida: os pratos e a ida do rascunho da
// decisão 004, três meses (o 1 com uma oferta boa, o 2 com uma ruim e o 3 sem
// oferta) e uma tabela de melhorias pequena (um sofá, uma cerca de duas peças
// e janelas que só melhoram em conjunto) e um micro-ondas que começa sem
// estar na casa (nível 0) e só tem o nível 1 (mundo 2a.3).
const tarefas = ["Compras do mês", "Cortar a grama", "Cozinhar junto", "Arrumar a casa"];

export const ROTEIRO_DE_TESTE = Object.freeze({
  versao: "teste-1",
  melhorias: {
    sofa: { novo: "Sofá novo", alvos: ["movel-sofa"], precos: { 2: 21000, 3: 90000 } },
    cerca: { novo: "Cerca nova", alvos: ["cerca-1", "cerca-2"], precos: { 2: 6000, 3: 12000 } },
    janelas: { novo: "Janelas novas", alvos: ["janela-1", "janela-2"], soConjunto: true, precos: { 2: 70000, 3: 120000 } },
    "micro-ondas": { novo: "Micro-ondas", alvos: ["movel-micro-ondas"], nivelInicial: 0, nivelMaximo: 1, precos: { 1: 30000 } },
  },
  pratos: [
    { id: "simples", nome: "Prato simples", precoSemanaCentavos: 25900, saude: 2, energia: 2 },
    { id: "colorido", nome: "Prato colorido", precoSemanaCentavos: 31300, saude: 3, energia: 3 },
    { id: "pratica", nome: "Comida prática", precoSemanaCentavos: 28200, saude: 1, energia: 0 },
  ],
  idaAoMercadao: { nome: "Ida ao Mercadão", custoCentavos: 900, energia: 10 },
  cortarGrama: { nome: "Cortar a grama", energia: 8, bemEstar: 3 },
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
    { mes: 3, meta: { nome: "Cerca da frente", icone: "cerca", precoCentavos: 48000 }, tarefas, oferta: null },
  ],
});
