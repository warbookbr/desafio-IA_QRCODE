// Objetos tocáveis do mundo: cada um junta um ou mais alvos (encaixes, ou os
// materiais "parede-interna" e "piso" da casa), diz onde o balão se ancora e
// se é melhorável por nível. Os alvos e o foco vêm dos encaixes do terreno
// (objetosDoTerreno, que recebe os encaixes); o jogo usa os do terreno atual (ENCAIXES, só o n1 hoje).
// Os textos, os níveis e os preços de exemplo ficam em exemplos.js. JavaScript puro.
import { daCasaParaMundo, ENCAIXES, MATERIAIS_POR_NIVEL, topoDoEncaixe } from "./encaixes.js";

// Alvos que não são encaixes: materiais da casa trocados por nível.
export const ALVOS_DE_MATERIAL = Object.freeze(Object.keys(MATERIAIS_POR_NIVEL));

// Materiais da casa que contam como um alvo de material: as divisórias
// translúcidas do banheiro fazem parte das paredes de dentro (decisão 005).
const MATERIAL_COMO_ALVO = Object.freeze({ "parede-translucida": "parede-interna" });

/** O alvo de material tocado pelo nome do material da casa ("parede-translucida" -> "parede-interna"), ou null. */
export function alvoDoMaterial(nome) {
  if (ALVOS_DE_MATERIAL.includes(nome)) return nome;
  return MATERIAL_COMO_ALVO[nome] ?? null;
}

/**
 * Ordem da lista acessível (Tab). `alvos` é o id de um encaixe, a lista de
 * materiais da casa ou { prefixo } (todos os encaixes do terreno com esse
 * começo). `foco` é o alvo usado quando o objeto é aberto pela lista (num
 * grupo, o módulo de referência, ou o primeiro se ele não está no terreno);
 * `ponto`, quando há, é onde o balão se ancora (em coordenadas da casa).
 */
const DEFINICOES = [
  { id: "porta", nome: "Porta", alvos: ["porta-entrada"] },
  { id: "geladeira", nome: "Geladeira", alvos: ["movel-geladeira"] },
  { id: "fogao", nome: "Fogão", alvos: ["movel-fogao"] },
  { id: "mesa", nome: "Mesa", alvos: ["movel-mesa"] },
  { id: "sofa", nome: "Sofá", alvos: ["movel-sofa"] },
  { id: "cama", nome: "Cama", alvos: ["movel-cama"] },
  { id: "janelas", nome: "Janelas", alvos: { prefixo: "janela-" }, grupo: true, foco: "janela-1" },
  { id: "parede-interna", nome: "Paredes de dentro", alvos: ["parede-interna"], ponto: [0, 2.3, -2.55], interior: true },
  { id: "piso", nome: "Piso", alvos: ["piso"], ponto: [1.6, 0.1, 1.2], interior: true },
  { id: "grama", nome: "Grama alta", alvos: { prefixo: "grama-alta-" }, grupo: true, foco: "grama-alta-045", melhoravel: false },
  { id: "carro", nome: "Carro", alvos: ["carro"], melhoravel: false },
  // A cerca é vendida só a frente ou toda (decisão 004, seção H): o trecho da frente são os módulos "cerca-frente-".
  { id: "cerca", nome: "Cerca", alvos: { prefixo: "cerca-" }, grupo: true, foco: "cerca-frente-m1p5", trecho: { nome: "a frente", prefixo: "cerca-frente-" } },
  { id: "portao", nome: "Portão", alvos: ["portao", "portao-carro"], foco: "portao", melhoravel: false },
  // A placa À VENDA do terreno da expansão (ao lado no n1, nos fundos no n2; o n3 não tem): ponto de toque; a compra vem depois.
  // O toque vale no botão acessível (alvo de 44 px em volta da placa), não só na malha fina dela.
  { id: "placa-a-venda", nome: "Terreno à venda", alvos: ["placa-a-venda"], melhoravel: false, toqueNoBotao: true },
];

const INTERIOR = new Set(["porta", "geladeira", "fogao", "mesa", "sofa", "cama"]);

/**
 * Os objetos de um terreno (a lista de encaixes dele), com os alvos que existem nele: { OBJETOS,
 * objetoPorId, objetoDoAlvo, ALVOS_COM_NIVEL, pontoDoBalao }. Um objeto sem
 * nenhum alvo no terreno (a placa no n3) fica de fora.
 */
export function objetosDoTerreno(encaixes) {
  const porId = new Map(encaixes.map((e) => [e.id, e]));
  const existe = (alvo) => porId.has(alvo) || ALVOS_DE_MATERIAL.includes(alvo);
  const alvosDe = (alvos) => (Array.isArray(alvos) ? alvos.filter(existe) : encaixes.filter((e) => e.id.startsWith(alvos.prefixo)).map((e) => e.id));
  const objetos = Object.freeze(
    DEFINICOES.map((definicao) => ({ ...definicao, alvos: alvosDe(definicao.alvos) }))
      .filter((definicao) => definicao.alvos.length > 0)
      .map((definicao) =>
        Object.freeze({
          grupo: false,
          melhoravel: true,
          ponto: null,
          toqueNoBotao: false,
          trecho: null,
          ...definicao,
          foco: definicao.alvos.includes(definicao.foco) ? definicao.foco : definicao.alvos[0],
          interior: definicao.interior ?? INTERIOR.has(definicao.id),
          alvos: Object.freeze(definicao.alvos),
        }),
      ),
  );
  const porObjeto = new Map(objetos.map((objeto) => [objeto.id, objeto]));
  const porAlvo = new Map(objetos.flatMap((objeto) => objeto.alvos.map((alvo) => [alvo, objeto.id])));
  const objetoPorId = (id) => porObjeto.get(id);
  return Object.freeze({
    OBJETOS: objetos,
    objetoPorId,
    /** Id do objeto de um alvo (encaixe ou material), ou null. */
    objetoDoAlvo: (alvo) => porAlvo.get(alvo) ?? null,
    /** Todos os alvos que guardam nível (dos objetos melhoráveis). */
    ALVOS_COM_NIVEL: Object.freeze(objetos.filter((o) => o.melhoravel).flatMap((o) => o.alvos)),
    /** Ponto do mundo onde o balão do objeto se ancora, para um alvo dele (ou o de foco). */
    pontoDoBalao(objetoId, alvo = null) {
      const objeto = objetoPorId(objetoId);
      if (objeto.ponto) return daCasaParaMundo(objeto.ponto);
      return topoDoEncaixe(porId.get(alvo && objeto.alvos.includes(alvo) ? alvo : objeto.foco));
    },
  });
}

// O jogo, no terreno atual.
const DO_TERRENO_ATUAL = objetosDoTerreno(ENCAIXES);
export const { OBJETOS, objetoPorId, objetoDoAlvo, ALVOS_COM_NIVEL, pontoDoBalao } = DO_TERRENO_ATUAL;
