// Preços da casa pelo catálogo do conteúdo (src/conteudo/dados/bens.json, na
// cópia enxuta dados/precos-dos-bens.json, só com o nome e o preço de cada
// nível, para o bundle não levar as origens; um teste confere a cópia):
// o objeto do mundo aponta para um bem, e o preço de chegar a um nível é o do
// nível no catálogo, por alvo. Até o conteúdo 5 separar as paredes do piso, as
// duas metades de "paredes_e_piso" valem metade cada (as paredes ficam com a
// metade arredondada para baixo e o piso com o resto, para somarem o preço
// inteiro); na cerca (preço por metro), cada módulo conta como um metro. Puro.
import precos from "../dados/precos-dos-bens.json" with { type: "json" };

// Formato enxuto: { id: [[nome, precoCentavos] do nível 1, do 2 e do 3] }.
const BENS = new Map(Object.entries(precos).map(([id, niveis]) => [id, { niveis: niveis.map(([nome, precoCentavos], i) => ({ nivel: i + 1, nome, precoCentavos })) }]));

/** Objeto do mundo → { bem, metade }: o preço do alvo é o do bem, ou uma das metades dele. */
const BEM_DO_OBJETO = Object.freeze({
  geladeira: { bem: "geladeira" },
  fogao: { bem: "fogao" },
  mesa: { bem: "mesa" },
  sofa: { bem: "sofa" },
  cama: { bem: "cama" },
  porta: { bem: "portas" },
  janelas: { bem: "janelas" },
  "parede-interna": { bem: "paredes_e_piso", metade: "primeira" },
  piso: { bem: "paredes_e_piso", metade: "segunda" },
  cerca: { bem: "cerca" },
});

/** O nível de um bem do catálogo ({ nome, precoCentavos }), ou null se o bem ou o nível não existe. */
export function nivelDoBem(id, nivel) {
  const achado = BENS.get(id)?.niveis.find((n) => n.nivel === nivel);
  return achado ? { nome: achado.nome, precoCentavos: achado.precoCentavos } : null;
}

/** Preço, em centavos inteiros, de levar um alvo do objeto ao nível dado; null sem bem no catálogo. */
export function precoDoNivel(objetoId, nivel) {
  const ligacao = BEM_DO_OBJETO[objetoId];
  const doBem = ligacao && nivelDoBem(ligacao.bem, nivel);
  if (!doBem) return null;
  const primeira = Math.floor(doBem.precoCentavos / 2);
  if (ligacao.metade === "primeira") return primeira;
  if (ligacao.metade === "segunda") return doBem.precoCentavos - primeira;
  return doBem.precoCentavos;
}

/** Nome do nível no catálogo, para o balão (null sem bem). */
export function nomeDoNivel(objetoId, nivel) {
  const ligacao = BEM_DO_OBJETO[objetoId];
  return (ligacao && nivelDoBem(ligacao.bem, nivel)?.nome) ?? null;
}

export const OBJETOS_COM_PRECO = Object.freeze(Object.keys(BEM_DO_OBJETO));
