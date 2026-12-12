// Forma simples de cada encaixe: escolhe o construtor pela peça (ou pelo id),
// junta as partes por material e ajusta ao tamanho exato do encaixe. A forma
// fica dentro de um grupo do encaixe, posto em `pos` e girado em `rotY`.
import { Group } from "three";
import { estaPresente, nomeBase } from "../regras/encaixes.js";
import { casa, fachada, janela, porta, tampa, telhado } from "./formas_casa.js";
import { cama, fogao, geladeira, mesa, sofa } from "./formas_moveis.js";
import { arbusto, arvore, calcada, canteiro, carro, cerca, cercaCanto, patio, portao, rua } from "./formas_patio.js";
import { caminhoCurvo, gramaAlta, placaDeGrama, portaoCarro, terrenoBaldio } from "./formas_terreno.js";
import { vizinhaChique1, vizinhaChique2, vizinhaSimples } from "./formas_vizinhos.js";
import { ajustarAoTamanho, bloco, grupo, juntar } from "./pecas.js";

/** Forma simples de uma cor só, para as peças que só o GLB detalha (TV, cozinha, banheiro, garagem, horta, ala). */
const caixaDaCor = (cor, rente = false) => ([l, a, p]) => grupo([bloco(cor, [l, rente ? Math.max(a, 0.02) : a, p], [0, 0, 0], rente ? 0.01 : 0.04)]);

const CONSTRUTORES = {
  "casa-jogador": casa,
  "casa-jogador-fachada": fachada,
  "casa-jogador-telhado": telhado,
  "casa-jogador-tampa-baixa": tampa,
  "casa-jogador-tampa-alta": tampa,
  cerca,
  "cerca-canto": cercaCanto,
  portao,
  caminho: caminhoCurvo,
  "portao-carro": portaoCarro,
  "patio-placa": placaDeGrama,
  "grama-alta-a": gramaAlta,
  "grama-alta-b": gramaAlta,
  "grama-alta-c": gramaAlta,
  "terreno-baldio-a": terrenoBaldio,
  "terreno-baldio-b": terrenoBaldio,
  "carro-vizinho-1": carro,
  "carro-vizinho-2": carro,
  calcada,
  rua,
  patio,
  "canteiro-vazio": (t, n, o) => canteiro(t, n, { ...o, horta: false }),
  "canteiro-horta": (t, n, o) => canteiro(t, n, { ...o, horta: true }),
  carro,
  "carro-velho": carro,
  arvore,
  arbusto,
  "vizinha-simples": vizinhaSimples,
  "vizinha-chique-1": vizinhaChique1,
  "vizinha-chique-2": vizinhaChique2,
  geladeira,
  fogao,
  mesa,
  cama,
  sofa,
  porta,
  janela,
  "janela-pequena": janela,
  tv: caixaDaCor("carvao"),
  cozinha: caixaDaCor("pedra-clara"),
  "micro-ondas": caixaDaCor("eletro-novo"),
  banheiro: caixaDaCor("branco-quente"),
  "patio-placa-lisa": placaDeGrama,
  "entrada-carro": caixaDaCor("pedra", true),
  garagem: caixaDaCor("pedra-clara"),
  horta: caixaDaCor("terra", true),
  ala: caixaDaCor("bege"),
  "placa-a-venda": caixaDaCor("branco-quente"),
};

// Só recebem sombra (o chão e o que é rente a ele).
const SO_RECEBEM_SOMBRA = new Set(["patio", "patio-placa", "patio-placa-lisa", "entrada-carro", "terreno-baldio-a", "terreno-baldio-b", "rua", "calcada", "caminho"]);

/** Se existe forma simples para a peça. */
export const temForma = (peca) => Object.hasOwn(CONSTRUTORES, nomeBase(peca));

/**
 * A forma simples de um encaixe num nível, já fundida por material e com a
 * caixa envolvente igual ao tamanho. `niveis` traz os níveis dos materiais da casa.
 */
export function criarForma(encaixe, nivel = 1, niveis = {}) {
  const construtor = CONSTRUTORES[nomeBase(encaixe.peca)];
  if (!construtor) throw new RangeError(`Sem forma simples para a peça ${encaixe.peca} (${encaixe.id}).`);
  const forma = juntar(construtor(encaixe.tamanho, nivel, { id: encaixe.id, niveis }));
  forma.name = "forma-simples";
  const sombra = !SO_RECEBEM_SOMBRA.has(nomeBase(encaixe.peca));
  forma.traverse((filho) => {
    if (!filho.isMesh) return;
    filho.castShadow = sombra;
    filho.receiveShadow = true;
  });
  return ajustarAoTamanho(forma, alturaDaForma(encaixe));
}

// O gramado na forma simples fica rente (2 cm), abaixo das pedras do caminho.
const ALTURA_DO_GRAMADO = 0.02;
const alturaDaForma = ({ peca, tamanho: [l, a, p] }) => (nomeBase(peca) === "patio-placa-lisa" ? [l, Math.min(a, ALTURA_DO_GRAMADO), p] : [l, a, p]);

/** Grupo do encaixe (posição e giro do arquivo) com a forma simples dentro. */
export function criarEncaixe(encaixe, nivel = 1, niveis = {}) {
  const grupo = new Group();
  grupo.name = encaixe.id;
  grupo.userData = { encaixe: encaixe.id, nivel, fonte: "forma-simples" };
  grupo.position.set(...encaixe.pos);
  grupo.rotation.y = (encaixe.rotY * Math.PI) / 180;
  grupo.add(criarForma(encaixe, nivel, niveis));
  grupo.visible = estaPresente(encaixe, niveis);
  return grupo;
}
