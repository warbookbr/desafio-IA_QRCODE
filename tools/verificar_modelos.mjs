// Gate de recebimento dos modelos 3D (guia em docs/frentes/modelos-3d-estilo.md).
// Confere cada GLB de public/modelos/ lendo o arquivo direto (cabeçalho, bloco
// JSON e acessores), sem navegador:
// 1. Manifesto: todo GLB está em manifesto.json, no formato de entrega do
//    nos-modelar ({ versao, pecas: [{ peca, receita, commit, triangulos, kb,
//    cores, ancoras, partes? }] }), e toda entrada tem o seu arquivo. O arquivo
//    de uma peça é o último pedaço do nome sem o prefixo "jogo-"
//    ("jogo-produtos/caixa" -> caixa.glb), ou o campo opcional "arquivo".
// 2. Triângulos e tamanho (KB = bytes/1024) dentro do limite da categoria da
//    peça, ou da exceção dela, e o conjunto dentro do total
//    (src/compartilhado/visual/orcamento.json).
// 3. Cores: a cor de cada material (baseColorFactor, em linear) e, quando há
//    COLOR_0, a cor final de cada vértice (fator vezes cor do vértice) estão na
//    paleta (src/compartilhado/visual/paleta.json), com a tolerância de
//    src/compartilhado/visual/regras/cores.js. Sem o atributo NORMAL: o jogo
//    desenha com flatShading, que ignora as normais, e elas só pesariam.
// 4. Sem extensão do glTF (EXTENSOES_PERMITIDAS, hoje vazia).
// 5. Opaco: sem alfa menor que 1 nem alphaMode diferente de OPAQUE.
// 6. Sem imagem nem textura, e sem buffer externo: a peça é um GLB só. Fora os
//    GLB do manifesto, o manifesto.json e .gitkeep, nenhum arquivo, em nenhum
//    nível da pasta.
// 7. O manifesto bate com o arquivo: triângulos, KB (2 casas), o conjunto de
//    cores usadas e o conjunto de nós "ancora-*".
// Uso: node tools/verificar_modelos.mjs [pasta]   (padrão: public/modelos)
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { corDaPaleta, linearParaHex } from "../src/compartilhado/visual/regras/cores.js";
import orcamentoPadrao from "../src/compartilhado/visual/orcamento.json" with { type: "json" };

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFESTO = "manifesto.json";
const MAGICO = 0x46546c67;
const BLOCO_JSON = 0x4e4f534a;
const BLOCO_BIN = 0x004e4942;
// Extensões do glTF aceitas. Hoje nenhuma: compressão (Draco, meshopt) pede
// decodificador no jogo, e luzes ou variantes mudariam a cena. Acrescentar uma
// exige motivo no plano da frente.
const EXTENSOES_PERMITIDAS = new Set([]);
const COMPONENTES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const LEITORES = {
  5126: { bytes: 4, ler: (v, o) => v.getFloat32(o, true) },
  5121: { bytes: 1, ler: (v, o) => v.getUint8(o) / 255 },
  5123: { bytes: 2, ler: (v, o) => v.getUint16(o, true) / 65535 },
};

/** Todos os arquivos da pasta, em qualquer nível, relativos a ela e com "/", em ordem. */
function listarArquivos(pasta, prefixo = "") {
  return readdirSync(join(pasta, prefixo), { withFileTypes: true })
    .flatMap((entrada) => {
      const caminho = prefixo ? `${prefixo}/${entrada.name}` : entrada.name;
      return entrada.isDirectory() ? listarArquivos(pasta, caminho) : [caminho];
    })
    .sort();
}

const emKb = (bytes) => bytes / 1024;
const kbTexto = (kb) => `${kb.toFixed(2)} KB`;

/** Lê o GLB: { json, bin } (bin é um DataView do bloco binário, ou null). */
export function lerGlb(bytes) {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || vista.getUint32(0, true) !== MAGICO || vista.getUint32(4, true) !== 2) {
    throw new Error("não é um GLB (glTF 2.0 binário)");
  }
  const tamanhoJson = vista.getUint32(12, true);
  if (vista.getUint32(16, true) !== BLOCO_JSON || 20 + tamanhoJson > bytes.byteLength) {
    throw new Error("GLB sem o bloco JSON");
  }
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + tamanhoJson)));
  let bin = null;
  const inicio = 20 + tamanhoJson;
  if (inicio + 8 <= bytes.byteLength && vista.getUint32(inicio + 4, true) === BLOCO_BIN) {
    bin = new DataView(bytes.buffer, bytes.byteOffset + inicio + 8, vista.getUint32(inicio, true));
  }
  return { json, bin };
}

function triangulosDaPrimitiva(json, primitiva) {
  const modo = primitiva.mode ?? 4;
  const acessor = json.accessors?.[primitiva.indices ?? primitiva.attributes?.POSITION];
  const n = acessor?.count ?? 0;
  if (modo === 4) return Math.floor(n / 3);
  if (modo === 5 || modo === 6) return Math.max(0, n - 2);
  return 0; // pontos e linhas
}

/** Triângulos desenhados: soma das malhas de cada nó que usa uma (instâncias contam de novo). */
export function contarTriangulos(json) {
  const daMalha = (indice) => (json.meshes?.[indice]?.primitives ?? []).reduce((t, p) => t + triangulosDaPrimitiva(json, p), 0);
  const nosComMalha = (json.nodes ?? []).filter((no) => no.mesh !== undefined);
  if (nosComMalha.length === 0) return (json.meshes ?? []).reduce((t, _, i) => t + daMalha(i), 0);
  return nosComMalha.reduce((t, no) => t + daMalha(no.mesh), 0);
}

/** Cores [r, g, b] lineares distintas de um acessor (COLOR_0). */
function coresDoAcessor(json, bin, indice) {
  const acessor = json.accessors?.[indice];
  if (!acessor) throw new Error(`acessor ${indice} não existe`);
  if (acessor.sparse) throw new Error("COLOR_0 em acessor esparso, que o gate não lê");
  const leitor = LEITORES[acessor.componentType];
  const componentes = COMPONENTES[acessor.type];
  if (!leitor || componentes < 3) throw new Error(`COLOR_0 em formato não previsto (${acessor.componentType}, ${acessor.type})`);
  const vistaBuffer = json.bufferViews?.[acessor.bufferView];
  if (!vistaBuffer || vistaBuffer.buffer !== 0 || !bin) throw new Error("COLOR_0 fora do bloco binário do GLB");
  const passo = vistaBuffer.byteStride ?? leitor.bytes * componentes;
  const base = (vistaBuffer.byteOffset ?? 0) + (acessor.byteOffset ?? 0);
  const cores = new Map();
  for (let i = 0; i < acessor.count; i++) {
    const inicio = base + i * passo;
    const cor = [0, 1, 2].map((k) => leitor.ler(bin, inicio + k * leitor.bytes));
    cores.set(cor.map((c) => c.toFixed(4)).join(","), cor);
  }
  return [...cores.values()];
}

/** Problemas de cor e textura do GLB lido, e as cores usadas ("#RRGGBB", as da paleta pelo código dela). */
function problemasDoConteudo(json, bin) {
  const problemas = [];
  const cores = new Set();
  for (const extensao of new Set([...(json.extensionsUsed ?? []), ...(json.extensionsRequired ?? [])])) {
    if (!EXTENSOES_PERMITIDAS.has(extensao)) problemas.push(`usa a extensão ${extensao}, não permitida (o jogo carrega só glTF sem extensões)`);
  }
  for (const buffer of json.buffers ?? []) {
    if (buffer.uri !== undefined) {
      problemas.push(`usa buffer externo (uri "${String(buffer.uri).slice(0, 60)}"); a peça precisa ser um GLB só, com tudo dentro`);
    }
  }
  for (const [indice, material] of (json.materials ?? []).entries()) {
    const nome = `material "${material.name ?? indice}"`;
    if (material.alphaMode !== undefined && material.alphaMode !== "OPAQUE") {
      problemas.push(`${nome} tem alphaMode ${material.alphaMode}; o estilo é opaco (OPAQUE)`);
    }
    const alfa = material.pbrMetallicRoughness?.baseColorFactor?.[3];
    if (typeof alfa === "number" && alfa < 1) problemas.push(`${nome} tem alfa ${alfa}; o estilo é opaco (alfa 1)`);
  }
  const temTextura =
    (json.images?.length ?? 0) > 0 ||
    (json.textures?.length ?? 0) > 0 ||
    (json.materials ?? []).some((m) => JSON.stringify(m).includes("Texture"));
  if (temTextura) problemas.push("tem imagem ou textura embutida; as peças usam só cor de material da paleta");

  const vistas = new Set();
  const normais = new Set();
  const conferir = (linear, onde) => {
    const hex = linearParaHex(linear);
    if (vistas.has(`${onde}${hex}`)) return;
    vistas.add(`${onde}${hex}`);
    const daPaleta = corDaPaleta(linear);
    cores.add(daPaleta?.cor ?? hex);
    if (!daPaleta) problemas.push(`${onde} tem a cor ${hex}, fora da paleta (src/compartilhado/visual/paleta.json)`);
  };
  for (const malha of json.meshes ?? []) {
    for (const primitiva of malha.primitives ?? []) {
      const material = json.materials?.[primitiva.material];
      const nomeMaterial = material ? `material "${material.name ?? primitiva.material}"` : "material padrão (sem material)";
      const fator = material?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1];
      if (primitiva.attributes?.NORMAL !== undefined) {
        normais.add(malha.name ?? "?");
      }
      const corVertice = primitiva.attributes?.COLOR_0;
      if (corVertice === undefined) {
        conferir(fator, nomeMaterial);
        continue;
      }
      try {
        for (const cor of coresDoAcessor(json, bin, corVertice)) {
          conferir(cor.map((c, k) => c * fator[k]), `cor de vértice da malha "${malha.name ?? "?"}"`);
        }
      } catch (erro) {
        problemas.push(erro.message);
      }
    }
  }
  if (normais.size > 0) {
    const nomes = [...normais].map((nome) => `"${nome}"`).join(", ");
    problemas.push(`${normais.size} malha(s) com o atributo NORMAL (${nomes}); as peças saem sem normais (o jogo usa flatShading, que as ignora)`);
  }
  return { problemas, cores };
}

const kbDuasCasas = (bytes) => Math.round(emKb(bytes) * 100) / 100;
const listaOrdenada = (lista) => [...new Set(lista)].sort().join(", ") || "nenhuma";

/** Diferenças entre a entrada do manifesto e o que o arquivo tem. */
function problemasDoManifesto(entrada, { triangulos, bytes, cores, ancoras }) {
  const problemas = [];
  const comparar = (campo, doManifesto, doArquivo) => {
    if (doManifesto !== doArquivo) problemas.push(`o manifesto diz ${doManifesto}${campo}, o arquivo tem ${doArquivo}${campo}`);
  };
  if (Number.isInteger(entrada.triangulos)) comparar(" triângulos", entrada.triangulos, triangulos);
  if (typeof entrada.kb === "number") comparar(" KB", entrada.kb, kbDuasCasas(bytes));
  if (Array.isArray(entrada.cores)) {
    const doManifesto = listaOrdenada(entrada.cores.map((c) => String(c).toUpperCase()));
    const doArquivo = listaOrdenada([...cores]);
    if (doManifesto !== doArquivo) problemas.push(`cores: o manifesto diz ${doManifesto}; o arquivo usa ${doArquivo}`);
  }
  if (Array.isArray(entrada.ancoras)) {
    const doManifesto = listaOrdenada(entrada.ancoras);
    const doArquivo = listaOrdenada(ancoras);
    if (doManifesto !== doArquivo) problemas.push(`âncoras: o manifesto diz ${doManifesto}; o arquivo tem ${doArquivo}`);
  }
  return problemas;
}

/** Nome do arquivo GLB de uma entrada do manifesto. */
export function arquivoDaPeca(entrada) {
  if (typeof entrada.arquivo === "string") return entrada.arquivo;
  return `${String(entrada.peca).split("/").at(-1).replace(/^jogo-/, "")}.glb`;
}

/** Limite { triangulos, kb, categoria } de uma peça, ou null se ela não tem categoria. */
export function limiteDaPeca(peca, orcamento) {
  const categoria = orcamento.pecas?.[peca] ?? Object.entries(orcamento.prefixos ?? {}).find(([prefixo]) => peca.startsWith(prefixo))?.[1];
  const limite = orcamento.excecoes?.[peca] ?? orcamento.categorias?.[categoria];
  return limite ? { triangulos: limite.triangulos, kb: limite.kb, categoria: orcamento.excecoes?.[peca] ? `exceção de ${peca}` : categoria } : null;
}

function problemasDaEntrada(entrada) {
  const faltam = [];
  if (typeof entrada.peca !== "string" || entrada.peca === "") faltam.push("peca");
  if (typeof entrada.receita !== "string" || entrada.receita === "") faltam.push("receita");
  if (typeof entrada.commit !== "string" || !/^[0-9a-f]{7,40}$/.test(entrada.commit)) faltam.push("commit");
  if (!Number.isInteger(entrada.triangulos) || entrada.triangulos < 0) faltam.push("triangulos");
  if (typeof entrada.kb !== "number" || entrada.kb < 0) faltam.push("kb");
  if (!Array.isArray(entrada.cores) || !entrada.cores.every((c) => /^#[0-9A-Fa-f]{6}$/.test(c))) faltam.push("cores");
  if (!Array.isArray(entrada.ancoras) || !entrada.ancoras.every((a) => typeof a === "string" && a.startsWith("ancora-"))) {
    faltam.push("ancoras");
  }
  return faltam.length ? [`campo(s) ausente(s) ou inválido(s): ${faltam.join(", ")}`] : [];
}

/**
 * Confere a pasta de modelos. Devolve { ok, problemas: [texto], totalKb, modelos }.
 * `orcamento` (opcional) substitui src/compartilhado/visual/orcamento.json.
 */
export function verificarModelos(pasta, { orcamento = orcamentoPadrao } = {}) {
  const problemas = [];
  const arquivos = existsSync(pasta) ? listarArquivos(pasta) : [];
  const glbs = arquivos.filter((nome) => !nome.includes("/") && nome.toLowerCase().endsWith(".glb"));
  for (const arquivo of arquivos) {
    const permitido = glbs.includes(arquivo) || arquivo === MANIFESTO || arquivo.split("/").at(-1) === ".gitkeep";
    if (!permitido) {
      problemas.push(`${arquivo}: arquivo não permitido; a pasta dos modelos só guarda, na raiz, os GLB do manifesto e o ${MANIFESTO} (e .gitkeep).`);
    }
  }
  const caminhoManifesto = join(pasta, MANIFESTO);
  let pecas = [];
  if (!existsSync(caminhoManifesto)) {
    problemas.push(`${MANIFESTO}: não existe em ${pasta}; copie o manifesto da entrega do nos-modelar junto com os GLB.`);
  } else {
    try {
      const manifesto = JSON.parse(readFileSync(caminhoManifesto, "utf8"));
      if (!Array.isArray(manifesto.pecas)) throw new Error('falta a lista "pecas"');
      pecas = manifesto.pecas;
    } catch (erro) {
      problemas.push(`${MANIFESTO}: inválido (${erro.message}).`);
    }
  }

  const doManifesto = new Map();
  for (const entrada of pecas) {
    const nome = entrada?.peca ?? "(sem nome)";
    for (const problema of problemasDaEntrada(entrada ?? {})) problemas.push(`${MANIFESTO}: peça ${nome}: ${problema}.`);
    if (typeof entrada?.peca !== "string") continue;
    const arquivo = arquivoDaPeca(entrada);
    if (doManifesto.has(arquivo)) problemas.push(`${MANIFESTO}: peça ${nome}: o arquivo ${arquivo} já é de outra peça.`);
    doManifesto.set(arquivo, entrada);
    if (!glbs.includes(arquivo)) problemas.push(`${MANIFESTO}: peça ${nome}: o arquivo ${arquivo} não existe em ${pasta}.`);
  }

  let totalBytes = 0;
  for (const arquivo of glbs) {
    const bytes = readFileSync(join(pasta, arquivo));
    totalBytes += bytes.byteLength;
    const entrada = doManifesto.get(arquivo);
    if (!entrada) {
      problemas.push(`${arquivo}: GLB fora do manifesto; acrescente a entrada da peça em ${MANIFESTO} ou apague o arquivo.`);
    }
    let glb;
    try {
      glb = lerGlb(bytes);
    } catch (erro) {
      problemas.push(`${arquivo}: ${erro.message}.`);
      continue;
    }
    let conteudo, triangulos, ancoras;
    try {
      conteudo = problemasDoConteudo(glb.json, glb.bin);
      triangulos = contarTriangulos(glb.json);
      ancoras = (glb.json.nodes ?? []).map((no) => no.name).filter((nome) => typeof nome === "string" && nome.startsWith("ancora-"));
    } catch (erro) {
      problemas.push(`${arquivo}: JSON do GLB fora do formato do glTF (${erro.message}).`);
      continue;
    }
    for (const problema of conteudo.problemas) problemas.push(`${arquivo}: ${problema}.`);
    if (!entrada) continue;
    for (const problema of problemasDoManifesto(entrada, { triangulos, bytes: bytes.byteLength, cores: conteudo.cores, ancoras })) {
      problemas.push(`${arquivo}: ${problema}.`);
    }
    const limite = limiteDaPeca(entrada.peca, orcamento);
    if (!limite) {
      problemas.push(`${arquivo}: a peça ${entrada.peca} não tem categoria no orçamento (src/compartilhado/visual/orcamento.json).`);
      continue;
    }
    if (triangulos > limite.triangulos) {
      problemas.push(`${arquivo}: ${triangulos} triângulos; limite de ${limite.categoria}: ${limite.triangulos}.`);
    }
    const kb = emKb(bytes.byteLength);
    if (kb > limite.kb) problemas.push(`${arquivo}: ${kbTexto(kb)}; limite de ${limite.categoria}: ${limite.kb} KB.`);
  }

  const totalKb = emKb(totalBytes);
  if (totalKb > orcamento.totalKb) {
    problemas.push(`conjunto dos modelos: ${kbTexto(totalKb)}; limite de ${orcamento.totalKb} KB para todos os GLB juntos.`);
  }
  return { ok: problemas.length === 0, problemas, totalKb, modelos: glbs.length };
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const pasta = resolve(process.argv[2] ?? join(RAIZ, "public", "modelos"));
  const resultado = verificarModelos(pasta);
  if (resultado.ok) {
    console.log(`Modelos: ${resultado.modelos} GLB, ${kbTexto(resultado.totalKb)} de ${orcamentoPadrao.totalKb} KB; todos dentro do estilo e do orçamento.`);
  } else {
    console.error(`Modelos: ${resultado.problemas.length} problema(s) em ${pasta}:\n${resultado.problemas.map((p) => `- ${p}`).join("\n")}`);
  }
  process.exit(resultado.ok ? 0 : 1);
}
