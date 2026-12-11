// Regras puras da ferramenta de foto (tools/foto.mjs): leitura dos argumentos
// e detecção dos elementos da interface cortados pela borda da tela. Sem
// navegador, para os testes de unidade.
import { TERRENO_ATUAL } from "../src/mundo/regras/encaixes.js";
import { OBJETOS } from "../src/mundo/regras/objetos.js";

export const USO = "Uso: npm run foto -- <rua|casa|movel:<id>> <celular|computador> [tela-inicial|abertura|oferta|rancho|resumo|semana-3|balanco|inicio-do-mes] [--terreno n1|n2|n3] [--saida pasta]";

export const TAMANHOS = Object.freeze({
  celular: Object.freeze({ largura: 390, altura: 844 }),
  computador: Object.freeze({ largura: 1280, altura: 800 }),
});

/** Ids dos móveis do jogo atual: objetos cujos alvos são todos móveis da casa. */
export const MOVEIS = Object.freeze(OBJETOS.filter((o) => o.alvos.every((a) => a.startsWith("movel-"))).map((o) => o.id));

// Estados que a ferramenta conhece (tela-inicial: a escolha da dificuldade;
// abertura: a partida normal recém-começada, sem jogar nada); `falta` diz por
// que um ainda não dá para fotografar.
export const ESTADOS = Object.freeze({
  "tela-inicial": {},
  abertura: {},
  oferta: {},
  rancho: {},
  resumo: {},
  "semana-3": {},
  balanco: {},
  "inicio-do-mes": {},
});

const TERRENOS = ["n1", "n2", "n3"];

function erro(mensagem) {
  return new Error(`${mensagem}\n${USO}`);
}

function lerVista(texto) {
  if (texto === undefined) throw erro("Falta a vista.");
  if (texto === "rua" || texto === "casa") return { tipo: texto };
  if (texto.startsWith("movel:")) {
    const id = texto.slice("movel:".length);
    if (!MOVEIS.includes(id)) throw erro(`O móvel "${id}" não existe no jogo atual. Móveis: ${MOVEIS.join(", ")}.`);
    return { tipo: "movel", id };
  }
  throw erro(`A vista "${texto}" não existe. Vistas: rua, casa ou movel:<id>.`);
}

/**
 * Lê os argumentos de `npm run foto -- ...`. Devolve { vista, tamanho, estado,
 * terreno, saida } ou lança um Error com a mensagem para quem chamou (inclusive
 * para estado ou terreno que o jogo atual ainda não tem).
 */
export function lerArgumentos(argv) {
  const posicionais = [];
  const opcoes = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      posicionais.push(arg);
      continue;
    }
    // Só o primeiro "=" separa: o caminho de --saida pode ter "=".
    const igual = arg.indexOf("=");
    const nome = igual === -1 ? arg.slice(2) : arg.slice(2, igual);
    const valorJunto = igual === -1 ? undefined : arg.slice(igual + 1);
    if (nome !== "terreno" && nome !== "saida") throw erro(`A opção --${nome} não existe.`);
    const valor = valorJunto ?? argv[++i];
    if (valor === undefined || valor === "" || (valorJunto === undefined && valor.startsWith("--"))) throw erro(`Falta o valor de --${nome}.`);
    opcoes[nome] = valor;
  }
  const [textoVista, textoTamanho, textoEstado = "abertura", ...sobra] = posicionais;
  const vista = lerVista(textoVista);
  if (textoTamanho === undefined) throw erro("Falta o tamanho.");
  if (!Object.hasOwn(TAMANHOS, textoTamanho)) throw erro(`O tamanho "${textoTamanho}" não existe. Tamanhos: celular (390x844) ou computador (1280x800).`);
  if (sobra.length > 0) throw erro(`Argumentos sobrando: ${sobra.join(" ")}.`);
  if (!Object.hasOwn(ESTADOS, textoEstado)) throw erro(`O estado "${textoEstado}" não existe. Estados: ${Object.keys(ESTADOS).join(", ")}.`);
  if (ESTADOS[textoEstado].falta) throw erro(`O estado "${textoEstado}" ainda não existe no jogo: ${ESTADOS[textoEstado].falta}.`);
  const textoTerreno = opcoes.terreno ?? `n${TERRENO_ATUAL}`;
  if (!TERRENOS.includes(textoTerreno)) throw erro(`O terreno "${textoTerreno}" não existe. Terrenos: ${TERRENOS.join(", ")}.`);
  const terreno = Number(textoTerreno.slice(1));
  if (terreno !== TERRENO_ATUAL) throw erro(`O terreno "${textoTerreno}" ainda não existe no jogo: o jogo atual só mostra o terreno n${TERRENO_ATUAL}.`);
  return { vista, tamanho: { nome: textoTamanho, ...TAMANHOS[textoTamanho] }, estado: textoEstado, terreno, saida: opcoes.saida ?? null };
}

/** Nome do PNG: vista, tamanho, estado e terreno, sem dois-pontos (Windows). */
export function nomeDoArquivo({ vista, tamanho, estado, terreno }) {
  const nomeVista = vista.tipo === "movel" ? `movel-${vista.id}` : vista.tipo;
  return `${nomeVista}_${tamanho.nome}_${estado}_n${terreno}.png`;
}

// Meio pixel de folga: arredondamento do navegador não conta como corte.
const FOLGA = 0.5;

/**
 * Elementos fora da janela, cortados ou inteiros, com o mesmo critério do
 * foraDaJanela dos testes do mundo: passa meio pixel de qualquer borda.
 * Recebe [{ nome, x, y, largura, altura }] e { largura, altura }; devolve
 * "nome x,y larguraxaltura" por elemento.
 */
export function elementosCortados(retangulos, janela) {
  const r = Math.round;
  return retangulos
    .filter(({ x, y, largura, altura }) => x < -FOLGA || y < -FOLGA || x + largura > janela.largura + FOLGA || y + altura > janela.altura + FOLGA)
    .map(({ nome, x, y, largura, altura }) => `${nome} ${r(x)},${r(y)} ${r(largura)}x${r(altura)}`);
}

/** Nome de um elemento: o aria-label ou o primeiro texto, com os espaços juntados. */
export function nomeDoElemento(ariaLabel, textos) {
  if (ariaLabel) return ariaLabel;
  const primeiro = textos.map((t) => t.replace(/\s+/g, " ").trim()).find((t) => t !== "");
  return primeiro ?? "(sem nome)";
}
