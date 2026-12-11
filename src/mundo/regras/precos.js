// Preços da casa pelo catálogo do conteúdo (src/conteudo/dados/bens.json, na
// cópia enxuta dados/precos-dos-bens.json, só com o nome e o preço de cada
// nível, para o bundle não levar as origens; um teste confere a cópia):
// o objeto do mundo aponta para um bem, e o preço de chegar a um nível é o do
// nível no catálogo, por alvo. Até o conteúdo 5 separar as paredes do piso, as
// duas metades de "paredes_e_piso" valem metade cada; na cerca (preço por
// metro), cada módulo conta como um metro. Puro.
import precos from "../dados/precos-dos-bens.json" with { type: "json" };

const BENS = new Map(Object.entries(precos).map(([id, niveis]) => [id, { niveis }]));

/** Objeto do mundo → { bem, fator }: o preço do alvo é o do bem vezes o fator. */
const BEM_DO_OBJETO = Object.freeze({
  geladeira: { bem: "geladeira", fator: 1 },
  fogao: { bem: "fogao", fator: 1 },
  mesa: { bem: "mesa", fator: 1 },
  sofa: { bem: "sofa", fator: 1 },
  cama: { bem: "cama", fator: 1 },
  porta: { bem: "portas", fator: 1 },
  janelas: { bem: "janelas", fator: 1 },
  "parede-interna": { bem: "paredes_e_piso", fator: 0.5 },
  piso: { bem: "paredes_e_piso", fator: 0.5 },
  cerca: { bem: "cerca", fator: 1 },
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
  return doBem ? Math.round(doBem.precoCentavos * ligacao.fator) : null;
}

/** Nome do nível no catálogo, para o balão (null sem bem). */
export function nomeDoNivel(objetoId, nivel) {
  const ligacao = BEM_DO_OBJETO[objetoId];
  return (ligacao && nivelDoBem(ligacao.bem, nivel)?.nome) ?? null;
}

export const OBJETOS_COM_PRECO = Object.freeze(Object.keys(BEM_DO_OBJETO));
