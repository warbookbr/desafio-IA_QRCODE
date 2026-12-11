// Objetos tocáveis do mundo: cada um junta um ou mais alvos (encaixes, ou os
// materiais "parede-interna" e "piso" da casa), diz onde o balão se ancora e
// se é melhorável por nível. Os textos, os níveis e os preços de exemplo ficam
// em exemplos.js. JavaScript puro.
import { daCasaParaMundo, ENCAIXES, encaixePorId, MATERIAIS_POR_NIVEL, topoDoEncaixe } from "./encaixes.js";

const idsQueComecamCom = (prefixo) => ENCAIXES.filter((e) => e.id.startsWith(prefixo)).map((e) => e.id);

// Alvos que não são encaixes: materiais da casa trocados por nível.
export const ALVOS_DE_MATERIAL = Object.freeze(Object.keys(MATERIAIS_POR_NIVEL));

/**
 * Ordem da lista acessível (Tab). `foco` é o alvo usado quando o objeto é aberto
 * pela lista (num grupo, o módulo de referência); `ponto`, quando há, é onde o
 * balão se ancora (em coordenadas da casa).
 */
const DEFINICOES = [
  { id: "porta", nome: "Porta", alvos: ["porta-entrada"] },
  { id: "geladeira", nome: "Geladeira", alvos: ["movel-geladeira"] },
  { id: "fogao", nome: "Fogão", alvos: ["movel-fogao"] },
  { id: "mesa", nome: "Mesa", alvos: ["movel-mesa"] },
  { id: "sofa", nome: "Sofá", alvos: ["movel-sofa"] },
  { id: "cama", nome: "Cama", alvos: ["movel-cama"] },
  { id: "janelas", nome: "Janelas", alvos: idsQueComecamCom("janela-"), grupo: true, foco: "janela-1" },
  { id: "parede-interna", nome: "Paredes de dentro", alvos: ["parede-interna"], ponto: [0, 2.3, -2.55], interior: true },
  { id: "piso", nome: "Piso", alvos: ["piso"], ponto: [1.6, 0.1, 1.2], interior: true },
  { id: "grama", nome: "Grama alta", alvos: idsQueComecamCom("grama-alta-"), grupo: true, foco: "grama-alta-045", melhoravel: false },
  { id: "carro", nome: "Carro", alvos: ["carro"], melhoravel: false },
  { id: "cerca", nome: "Cerca", alvos: [...idsQueComecamCom("cerca-")], grupo: true, foco: "cerca-frente-m1p5" },
  { id: "portao", nome: "Portão", alvos: ["portao", "portao-carro"], foco: "portao", melhoravel: false },
  // A placa À VENDA do terreno ao lado: ponto de toque; a compra da expansão vem depois.
  { id: "placa-a-venda", nome: "Terreno à venda", alvos: idsQueComecamCom("placa-a-venda-"), foco: "placa-a-venda-expansao-n2", melhoravel: false },
];

export const OBJETOS = Object.freeze(
  DEFINICOES.map((definicao) =>
    Object.freeze({
      grupo: false,
      melhoravel: true,
      foco: definicao.alvos[0],
      ponto: null,
      ...definicao,
      interior: definicao.interior ?? ["porta", "geladeira", "fogao", "mesa", "sofa", "cama"].includes(definicao.id),
      alvos: Object.freeze([...definicao.alvos]),
    }),
  ),
);

const POR_ID = new Map(OBJETOS.map((objeto) => [objeto.id, objeto]));
const POR_ALVO = new Map(OBJETOS.flatMap((objeto) => objeto.alvos.map((alvo) => [alvo, objeto.id])));

export const objetoPorId = (id) => POR_ID.get(id);
/** Id do objeto de um alvo (encaixe ou material), ou null. */
export const objetoDoAlvo = (alvo) => POR_ALVO.get(alvo) ?? null;

/** Todos os alvos que guardam nível (dos objetos melhoráveis). */
export const ALVOS_COM_NIVEL = Object.freeze(OBJETOS.filter((o) => o.melhoravel).flatMap((o) => o.alvos));

/** Ponto do mundo onde o balão do objeto se ancora, para um alvo dele (ou o de foco). */
export function pontoDoBalao(objetoId, alvo = null) {
  const objeto = objetoPorId(objetoId);
  if (objeto.ponto) return daCasaParaMundo(objeto.ponto);
  const encaixe = encaixePorId(alvo && objeto.alvos.includes(alvo) ? alvo : objeto.foco);
  return topoDoEncaixe(encaixe);
}
