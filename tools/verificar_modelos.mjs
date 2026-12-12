// Gate de recebimento dos modelos 3D no guia de estilo v2 (docs/frentes/modelos-3d-estilo.md).
// Confere cada GLB de public/modelos/ lendo o arquivo direto (tools/glb.mjs), sem navegador:
// 1. Manifesto: todo GLB está em manifesto.json, no formato de entrega do
//    nos-modelar ({ versao, pecas: [{ peca, receita, commit, triangulos, kb,
//    cores, ancoras, partes? }] }), e toda entrada tem o seu arquivo. O arquivo
//    de uma peça é o último pedaço do nome sem o prefixo "jogo-"
//    ("jogo-produtos/caixa" -> caixa.glb), ou o campo opcional "arquivo".
// 2. Triângulos e tamanho (KB = bytes/1024) dentro do teto do tipo da peça no
//    guia, ou da exceção dela, e os grupos (a casa do jogador de cada nível:
//    corpo, fachada e telhado juntos) dentro do teto do grupo
//    (src/compartilhado/visual/orcamento.json).
// 3. Paleta v2 (src/compartilhado/visual/paleta.json): cada material tem o nome
//    de uma cor da paleta e a cor dessa entrada (tolerância de
//    src/compartilhado/visual/regras/cores.js); "parede-interna" e "piso", que o
//    jogo recolore, só precisam de uma cor da paleta. Com
//    COLOR_0, vale a cor final de cada vértice. Sem o atributo NORMAL: o jogo
//    calcula as normais na carga.
// 4. Opaco e sem emissivo, menos os materiais transparentes do orçamento, cada
//    um só nas peças dele (a tela de sombreamento na horta n2, o plástico de
//    estufa na n3 e a parede translúcida nas casas do jogador n1 a n3): BLEND,
//    dos dois lados e com o alfa da paleta. A parede translúcida, além disso,
//    só nas malhas de transparentes.malhas (as divisórias do banheiro).
// 5. Sem extensão do glTF (nem dentro de um material, nó ou malha), sem imagem
//    nem textura, sem buffer externo e sem marca nos nomes de nó, malha,
//    material e cena (lista de src/conteudo/regras/marcas_barradas.js); na
//    pasta, só os GLB do manifesto, manifesto.json e a origem (terceiros.json e
//    LICENSE). Todo byte da pasta entra no total guardado.
// 6. O manifesto bate com o arquivo: triângulos, KB (2 casas), cores e âncoras.
// 7. Níveis: <base>-n1 a -n3 com a origem no chão e a mesma pegada e o mesmo
//    centro (a horta cresce por nível, com a origem na borda da frente).
// 8. Peso: o pior caso de uma cena (cada peça dela no nível mais pesado que
//    existe, cada arquivo uma vez) até cenaKb, e tudo o que fica guardado até
//    totalKb. Informa também o que a cena n1 baixa de fato, com a lista dos
//    modelos que o jogo leva no código (src/mundo/dados/modelos.json, que tem de
//    bater com os GLB da pasta; o manifesto completo não é baixado).
// Uso: node tools/verificar_modelos.mjs [pasta]   (padrão: public/modelos)
//      node tools/verificar_modelos.mjs --gerar-lista   (reescreve a lista do jogo pela pasta)
import { existsSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { corDaPaleta, corPorNome, ehACorDoNome, ehNomeDaPaleta, linearParaHex, opacidadePorNome } from "../src/compartilhado/visual/regras/cores.js";
import { procurarMarcas } from "../src/conteudo/regras/marcas_barradas.js";
import orcamentoPadrao from "../src/compartilhado/visual/orcamento.json" with { type: "json" };
import { caixaDoGlb, contarTriangulos, lerGlb } from "./glb.mjs";

export { contarTriangulos, lerGlb };

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFESTO = "manifesto.json";
// Lista dos GLB que o jogo leva no código (no lugar de baixar o manifesto inteiro).
export const LISTA_DO_JOGO = join(RAIZ, "src", "mundo", "dados", "modelos.json");
const ARQUIVOS_DA_ORIGEM = new Set(["terceiros.json", "LICENSE"]);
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
/** Problemas de cor de um material sem COLOR_0: o nome é a cor da paleta (ou um material livre do orçamento). */
function problemasDoNome(nome, linear, livres) {
  const hex = linearParaHex(linear);
  const daPaleta = corDaPaleta(linear);
  const onde = `material "${nome}"`;
  if (livres.has(nome)) return daPaleta ? [] : [`${onde} tem a cor ${hex}, fora da paleta v2 (src/compartilhado/visual/paleta.json)`];
  if (!ehNomeDaPaleta(nome)) {
    const cor = daPaleta ? `é "${daPaleta.nome}"` : "está fora da paleta";
    return [`${onde}: o nome não é de uma cor da paleta v2 (o material leva o nome da cor); a cor ${hex} ${cor}`];
  }
  if (ehACorDoNome(linear, nome)) return [];
  const qual = daPaleta ? `é a cor "${daPaleta.nome}"` : "fora da paleta";
  return [`${onde} tem a cor ${hex} (${qual}); a cor "${nome}" da paleta é ${corPorNome(nome)}`];
}

/** As peças de cada material transparente do orçamento ({ "tela-sombreamento": ["jogo-horta-n2"] }). */
function pecasDosTransparentes(orcamento) {
  const porMaterial = new Map();
  for (const [peca, materiais] of Object.entries(orcamento.transparentes?.pecas ?? {})) {
    for (const material of materiais) porMaterial.set(material, [...(porMaterial.get(material) ?? []), peca]);
  }
  return porMaterial;
}

/** "a", "a e b", "a, b e c". */
const listaEmTexto = (itens) => (itens.length < 2 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`);

/** Problemas de transparência e emissivo de um material: só os transparentes do orçamento, na peça deles. */
function problemasDoMaterial(material, indice, peca, orcamento) {
  const problemas = [];
  const nome = `material "${material.name ?? indice}"`;
  const pecasDele = pecasDosTransparentes(orcamento).get(material.name);
  const modoTransparente = orcamento.transparentes?.alphaMode ?? "BLEND";
  const alfa = material.pbrMetallicRoughness?.baseColorFactor?.[3];
  const emissivo = material.emissiveFactor;
  if (Array.isArray(emissivo) && emissivo.some((v) => v !== 0)) {
    problemas.push(`${nome} tem emissivo [${emissivo.join(", ")}]; as peças não brilham (emissiveFactor zero ou ausente)`);
  }
  for (const extensao of Object.keys(material.extensions ?? {})) {
    if (!EXTENSOES_PERMITIDAS.has(extensao)) problemas.push(`${nome} usa a extensão ${extensao}, não permitida (o jogo carrega só glTF sem extensões)`);
  }
  const transparente = (material.alphaMode ?? "OPAQUE") !== "OPAQUE" || (typeof alfa === "number" && alfa < 1);
  if (pecasDele && !pecasDele.includes(peca)) {
    problemas.push(`${nome} é translúcido e só entra em ${listaEmTexto(pecasDele)} (decisão 003 F e decisão da usuária em 2026-12-12)`);
    return problemas;
  }
  if (!pecasDele) {
    const lista = listaEmTexto([...pecasDosTransparentes(orcamento)].map(([m, p]) => `${m} (${listaEmTexto(p)})`));
    if (material.alphaMode !== undefined && material.alphaMode !== "OPAQUE") {
      problemas.push(`${nome} tem alphaMode ${material.alphaMode}; o estilo é opaco (OPAQUE), e só ${lista} são ${modoTransparente}`);
    }
    if (typeof alfa === "number" && alfa < 1) problemas.push(`${nome} tem alfa ${alfa}; o estilo é opaco (alfa 1), menos ${lista}`);
    return problemas;
  }
  // A tela, o plástico e a parede do banheiro são translúcidos sempre: BLEND, dos dois lados e com o alfa da paleta.
  if (!transparente || (material.alphaMode ?? "OPAQUE") === "OPAQUE") {
    problemas.push(`${nome} é opaco; ele é sempre ${modoTransparente}, com o alfa da paleta`);
  } else if (material.alphaMode !== modoTransparente) {
    problemas.push(`${nome} tem alphaMode ${material.alphaMode}; a transparência de ${material.name} é ${modoTransparente}`);
  }
  const esperado = opacidadePorNome(material.name);
  const lido = typeof alfa === "number" ? alfa : 1;
  if (esperado !== null && Math.abs(lido - esperado) > 0.01) problemas.push(`${nome} tem alfa ${lido}; a paleta pede ${esperado}`);
  if (material.doubleSided !== true) problemas.push(`${nome} não é dos dois lados (doubleSided); a tela, o plástico e a parede do banheiro se veem dos dois lados`);
  return problemas;
}

/** Materiais transparentes presos a certas malhas (a parede translúcida só nas divisórias do banheiro). */
function problemasDasMalhas(json, orcamento) {
  const problemas = [];
  const permitidas = orcamento.transparentes?.malhas ?? {};
  for (const malha of json.meshes ?? []) {
    for (const primitiva of malha.primitives ?? []) {
      const nome = json.materials?.[primitiva.material]?.name;
      const lista = permitidas[nome];
      if (lista && !lista.includes(malha.name)) {
        problemas.push(`material "${nome}" está na malha "${malha.name ?? "sem nome"}"; ele só entra nas malhas ${listaEmTexto(lista)}`);
      }
    }
  }
  return problemas;
}

/** Marcas nos nomes de nó, malha, material e cena. */
function problemasDosNomes(json) {
  const problemas = [];
  const grupos = [
    ["do nó", json.nodes],
    ["da malha", json.meshes],
    ["do material", json.materials],
    ["da cena", json.scenes],
  ];
  for (const [onde, lista] of grupos) {
    for (const item of lista ?? []) {
      if (typeof item?.name !== "string") continue;
      for (const marca of procurarMarcas(item.name)) problemas.push(`o nome ${onde} "${item.name}" contém a marca "${marca}"; use um nome genérico`);
    }
  }
  return problemas;
}

/** Extensões escritas dentro de nós, malhas, primitivas e cenas (as do material ficam em problemasDoMaterial). */
function extensoesInternas(json) {
  const itens = [json, ...(json.nodes ?? []), ...(json.meshes ?? []), ...(json.meshes ?? []).flatMap((m) => m.primitives ?? []), ...(json.scenes ?? [])];
  return itens.flatMap((item) => Object.keys(item?.extensions ?? {}));
}

function problemasDoConteudo(json, bin, orcamento, peca) {
  const problemas = [];
  const livres = new Set(orcamento.materiaisDeNivel ?? []);
  const cores = new Set();
  for (const extensao of new Set([...(json.extensionsUsed ?? []), ...(json.extensionsRequired ?? []), ...extensoesInternas(json)])) {
    if (!EXTENSOES_PERMITIDAS.has(extensao)) problemas.push(`usa a extensão ${extensao}, não permitida (o jogo carrega só glTF sem extensões)`);
  }
  problemas.push(...problemasDosNomes(json));
  for (const buffer of json.buffers ?? []) {
    if (buffer.uri !== undefined) {
      problemas.push(`usa buffer externo (uri "${String(buffer.uri).slice(0, 60)}"); a peça precisa ser um GLB só, com tudo dentro`);
    }
  }
  for (const [indice, material] of (json.materials ?? []).entries()) problemas.push(...problemasDoMaterial(material, indice, peca, orcamento));
  problemas.push(...problemasDasMalhas(json, orcamento));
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
    if (!daPaleta) problemas.push(`${onde} tem a cor ${hex}, fora da paleta v2 (src/compartilhado/visual/paleta.json)`);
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
        const hex = linearParaHex(fator);
        cores.add(corDaPaleta(fator)?.cor ?? hex);
        const chave = `${nomeMaterial}${hex}`;
        if (!vistas.has(chave)) {
          vistas.add(chave);
          if (!material) problemas.push(`${nomeMaterial} tem a cor ${hex}, fora da paleta; cada malha usa um material com o nome da cor`);
          else problemas.push(...problemasDoNome(material.name ?? String(primitiva.material), fator, livres));
        }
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
    problemas.push(`${normais.size} malha(s) com o atributo NORMAL (${nomes}); as peças saem sem normais (o jogo as calcula na carga, com computeVertexNormals)`);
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
  // Vale o prefixo mais longo que casar ("jogo-portao-carro-" antes de "jogo-portao-").
  const prefixo = Object.keys(orcamento.prefixos ?? {})
    .filter((p) => peca.startsWith(p))
    .sort((a, b) => b.length - a.length)[0];
  const categoria = orcamento.pecas?.[peca] ?? orcamento.prefixos?.[prefixo];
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

const NIVEL = /^(.+)-n([1-3])\.glb$/;
// Sem "-0.00": um centro em -0,001 m aparece como 0.00.
const doisDigitos = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
const medida = ([l, f]) => `${doisDigitos(l)} × ${doisDigitos(f)} m`;
const ponto = ([x, z]) => `(${doisDigitos(x)}; ${doisDigitos(z)})`;

/**
 * Níveis de uma mesma peça (<base>-n1 a -n3): origem no chão, a mesma pegada
 * (largura e fundo) e o mesmo centro, com a tolerância do orçamento; as bases
 * das exceções guardam a origem na borda da frente ("frente") ou só no chão ("livre").
 */
function problemasDosNiveis(caixas, orcamento) {
  const problemas = [];
  const { toleranciaM = 0.15, excecoes = {} } = orcamento.niveis ?? {};
  const porBase = new Map();
  for (const [arquivo, caixa] of caixas) {
    const achado = arquivo.match(NIVEL);
    if (!achado) continue;
    if (!porBase.has(achado[1])) porBase.set(achado[1], []);
    porBase.get(achado[1]).push({ arquivo, nivel: Number(achado[2]), caixa });
  }
  for (const [base, niveis] of porBase) {
    niveis.sort((a, b) => a.nivel - b.nivel);
    const excecao = excecoes[base];
    for (const { arquivo, caixa } of niveis) {
      if (Math.abs(caixa.min[1]) > 0.01) problemas.push(`${arquivo}: a base está em y = ${doisDigitos(caixa.min[1])} m; a origem fica no chão (y = 0).`);
    }
    if (excecao?.origem === "livre") continue;
    // Níveis que o guia deixa com outra pegada (o sofá n1): só a origem no chão.
    const livres = new Set(excecao?.niveisLivres ?? []);
    const comparados = niveis.filter(({ nivel }) => !livres.has(nivel));
    const tolerancia = excecao?.toleranciaM ?? toleranciaM;
    const pegadaDe = (c) => [c.max[0] - c.min[0], c.max[2] - c.min[2]];
    const centroDe = (c) => [(c.max[0] + c.min[0]) / 2, (c.max[2] + c.min[2]) / 2];
    if (excecao?.origem === "frente") {
      for (const { arquivo, nivel, caixa } of niveis) {
        const pegada = pegadaDe(caixa);
        const esperada = excecao.pegadas?.[nivel];
        if (Math.abs(caixa.max[2]) > toleranciaM) {
          problemas.push(`${arquivo}: a frente da pegada está em z = ${doisDigitos(caixa.max[2])}; a origem fica no centro da borda da frente (z = 0).`);
        }
        if (Math.abs(centroDe(caixa)[0]) > toleranciaM) problemas.push(`${arquivo}: centro da pegada em x = ${doisDigitos(centroDe(caixa)[0])}; a origem fica no centro da borda da frente (x = 0).`);
        if (esperada && pegada.some((v, i) => Math.abs(v - esperada[i]) > toleranciaM)) {
          problemas.push(`${arquivo}: pegada ${medida(pegada)}; o nível ${nivel} da ${base} tem ${esperada[0]} × ${esperada[1]} m.`);
        }
      }
      continue;
    }
    if (comparados.length === 0) continue;
    const [primeiro, ...outros] = comparados;
    for (const { arquivo, caixa } of outros) {
      const [pegada, referencia] = [pegadaDe(caixa), pegadaDe(primeiro.caixa)];
      if (pegada.some((v, i) => Math.abs(v - referencia[i]) > tolerancia)) {
        problemas.push(`${arquivo}: pegada ${medida(pegada)}; ${primeiro.arquivo} tem ${medida(referencia)} (mesma pegada nos três níveis, tolerância de ${tolerancia} m).`);
      }
      const [centro, centroReferencia] = [centroDe(caixa), centroDe(primeiro.caixa)];
      if (centro.some((v, i) => Math.abs(v - centroReferencia[i]) > tolerancia)) {
        problemas.push(`${arquivo}: centro da pegada em ${ponto(centro)}; ${primeiro.arquivo} tem ${ponto(centroReferencia)} (mesma origem nos três níveis).`);
      }
    }
  }
  return problemas;
}

/** Grupos do orçamento (a casa de cada nível): soma de triângulos e KB das peças presentes. */
function problemasDosGrupos(medidas, orcamento) {
  const problemas = [];
  for (const [nome, grupo] of Object.entries(orcamento.grupos ?? {})) {
    const presentes = grupo.pecas.map((peca) => medidas.get(peca)).filter(Boolean);
    if (presentes.length === 0) continue;
    const triangulos = presentes.reduce((t, m) => t + m.triangulos, 0);
    const kb = presentes.reduce((t, m) => t + m.kb, 0);
    if (triangulos > grupo.triangulos) problemas.push(`${nome}: ${triangulos} triângulos; limite ${grupo.triangulos}.`);
    if (kb > grupo.kb) problemas.push(`${nome}: ${kbTexto(kb)}; limite ${grupo.kb} KB.`);
  }
  return problemas;
}

/** "sofa-n1.glb" -> "sofa"; "arbusto.glb" -> "arbusto". */
const baseDoArquivo = (arquivo) => arquivo.replace(/\.glb$/i, "").replace(/-n\d+$/, "");

/**
 * Pior caso de uma cena: para cada peça da lista, o arquivo mais pesado entre
 * <base>.glb e <base>-n1 a -n3 que está na pasta; cada arquivo conta uma vez.
 */
function medirPiorCaso(lista, tamanhos) {
  const escolhidos = new Set();
  for (const base of new Set(lista.map(baseDoArquivo))) {
    const candidatos = [`${base}.glb`, ...[1, 2, 3].map((n) => `${base}-n${n}.glb`)].filter((arquivo) => tamanhos.has(arquivo));
    if (candidatos.length === 0) continue;
    escolhidos.add(candidatos.reduce((maior, arquivo) => (tamanhos.get(arquivo) > tamanhos.get(maior) ? arquivo : maior)));
  }
  const arquivos = [...escolhidos].sort();
  return { arquivos, kb: emKb(arquivos.reduce((t, arquivo) => t + tamanhos.get(arquivo), 0)) };
}

/** O que uma cena baixa de fato: os arquivos dela que estão na pasta, cada um uma vez, mais a lista dos modelos (bytes). */
function medirCena(lista, tamanhos, bytesDaLista = 0) {
  const arquivos = [...new Set(lista)].filter((arquivo) => tamanhos.has(arquivo));
  const glbKb = emKb(arquivos.reduce((t, arquivo) => t + tamanhos.get(arquivo), 0));
  return { arquivos: arquivos.length, glbKb, listaKb: emKb(bytesDaLista), kb: glbKb + emKb(bytesDaLista) };
}

/** Lê a lista dos modelos do jogo ({ arquivos: [...] }) e compara com os GLB da pasta. */
function conferirListaDoJogo(caminho, glbs) {
  let lista;
  try {
    lista = JSON.parse(readFileSync(caminho, "utf8")).arquivos;
    if (!Array.isArray(lista)) throw new Error('falta a lista "arquivos"');
  } catch (erro) {
    return { bytes: 0, problemas: [`lista dos modelos do jogo (${caminho}): inválida (${erro.message}); gere com node tools/verificar_modelos.mjs --gerar-lista.`] };
  }
  const bytes = statSync(caminho).size;
  const falta = glbs.filter((arquivo) => !lista.includes(arquivo));
  const sobra = lista.filter((arquivo) => !glbs.includes(arquivo));
  if (falta.length === 0 && sobra.length === 0) return { bytes, problemas: [] };
  const partes = [falta.length ? `falta ${falta.join(", ")}` : null, sobra.length ? `sobra ${sobra.join(", ")}` : null].filter(Boolean).join("; ");
  return { bytes, problemas: [`lista dos modelos do jogo (${caminho}) não bate com a pasta: ${partes}; gere de novo com node tools/verificar_modelos.mjs --gerar-lista.`] };
}

/** Conteúdo da lista dos modelos do jogo para os GLB da pasta, em ordem. */
export const textoDaLista = (glbs) => `${JSON.stringify({ arquivos: [...glbs].sort() }, null, 2)}\n`;

/**
 * Confere a pasta de modelos. Devolve { ok, problemas: [texto], totalKb,
 * manifestoKb, modelos, piorCaso, cenaN1 }; totalKb conta todo byte da pasta.
 * `orcamento` (opcional) substitui src/compartilhado/visual/orcamento.json;
 * `piorCaso` é a lista dos arquivos que a maior cena usa (de qualquer nível),
 * conferida contra cenaKb; `cenaN1`, os arquivos que a cena n1 baixa (só
 * informa); `listaDoJogo`, o caminho da lista dos modelos que o jogo leva no
 * código, que tem de bater com os GLB da pasta e entra no peso da cena n1.
 */
export function verificarModelos(pasta, { orcamento = orcamentoPadrao, piorCaso = null, cenaN1 = null, listaDoJogo = null } = {}) {
  const problemas = [];
  const arquivos = existsSync(pasta) ? listarArquivos(pasta) : [];
  const glbs = arquivos.filter((nome) => !nome.includes("/") && nome.toLowerCase().endsWith(".glb"));
  let todosOsBytes = 0;
  for (const arquivo of arquivos) {
    todosOsBytes += statSync(join(pasta, arquivo)).size;
    const permitido = glbs.includes(arquivo) || arquivo === MANIFESTO || ARQUIVOS_DA_ORIGEM.has(arquivo);
    if (!permitido) {
      problemas.push(`${arquivo}: arquivo não permitido; a pasta dos modelos só guarda, na raiz, os GLB do manifesto, o ${MANIFESTO} e a origem (terceiros.json e LICENSE).`);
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
  const tamanhos = new Map();
  const caixas = new Map();
  const medidas = new Map();
  for (const arquivo of glbs) {
    const bytes = readFileSync(join(pasta, arquivo));
    totalBytes += bytes.byteLength;
    tamanhos.set(arquivo, bytes.byteLength);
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
      conteudo = problemasDoConteudo(glb.json, glb.bin, orcamento, entrada?.peca);
      triangulos = contarTriangulos(glb.json);
      caixas.set(arquivo, caixaDoGlb(glb.json));
      ancoras = (glb.json.nodes ?? []).map((no) => no.name).filter((nome) => typeof nome === "string" && nome.startsWith("ancora-"));
    } catch (erro) {
      problemas.push(`${arquivo}: JSON do GLB fora do formato do glTF (${erro.message}).`);
      continue;
    }
    for (const problema of conteudo.problemas) problemas.push(`${arquivo}: ${problema}.`);
    if (!entrada) continue;
    medidas.set(entrada.peca, { triangulos, kb: emKb(bytes.byteLength) });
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

  problemas.push(...problemasDosGrupos(medidas, orcamento), ...problemasDosNiveis(caixas, orcamento));

  const totalKb = emKb(todosOsBytes);
  if (totalKb > orcamento.totalKb) {
    problemas.push(`conjunto dos modelos: ${kbTexto(totalKb)}; limite de ${orcamento.totalKb} KB para tudo o que fica guardado na pasta.`);
  }
  const lista = listaDoJogo ? conferirListaDoJogo(listaDoJogo, glbs) : { bytes: 0, problemas: [] };
  problemas.push(...lista.problemas);
  const pior = piorCaso ? medirPiorCaso(piorCaso, tamanhos) : null;
  if (pior && orcamento.cenaKb !== undefined && pior.kb > orcamento.cenaKb) {
    problemas.push(`pior caso da cena: ${pior.arquivos.length} GLB, ${kbTexto(pior.kb)}; limite de ${orcamento.cenaKb} KB para o que uma cena baixa.`);
  }
  const manifestoKb = existsSync(caminhoManifesto) ? emKb(statSync(caminhoManifesto).size) : 0;
  return {
    ok: problemas.length === 0,
    problemas,
    totalKb,
    glbKb: emKb(totalBytes),
    manifestoKb,
    modelos: glbs.length,
    piorCaso: pior,
    cenaN1: cenaN1 ? medirCena(cenaN1, tamanhos, lista.bytes) : null,
  };
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  if (process.argv[2] === "--gerar-lista") {
    const glbs = listarArquivos(join(RAIZ, "public", "modelos")).filter((nome) => !nome.includes("/") && nome.toLowerCase().endsWith(".glb"));
    writeFileSync(LISTA_DO_JOGO, textoDaLista(glbs));
    console.log(`Modelos: lista do jogo com ${glbs.length} GLB gravada em ${LISTA_DO_JOGO}.`);
    process.exit(0);
  }
  const pasta = resolve(process.argv[2] ?? join(RAIZ, "public", "modelos"));
  // As cenas vêm do mundo (src/mundo/regras/terrenos.js): o pior caso é o terreno n3 com a ala; a n1 é a do jogo hoje.
  const { arquivosDaCena, pecasDoPiorCaso } = await import("../src/mundo/regras/terrenos.js");
  const disponiveis = new Set(existsSync(pasta) ? listarArquivos(pasta) : []);
  const resultado = verificarModelos(pasta, { piorCaso: pecasDoPiorCaso(), cenaN1: [...arquivosDaCena(1, disponiveis)], listaDoJogo: LISTA_DO_JOGO });
  const { cenaN1 } = resultado;
  const resumo = [
    `guardados ${kbTexto(resultado.totalKb)} de ${orcamentoPadrao.totalKb} KB (${resultado.modelos} GLB com ${kbTexto(resultado.glbKb)}, manifesto ${kbTexto(resultado.manifestoKb)} não baixado, origem ${kbTexto(resultado.totalKb - resultado.glbKb - resultado.manifestoKb)})`,
    `pior caso da cena (terreno n3, ala e cada peça no nível mais pesado): ${resultado.piorCaso.arquivos.length} GLB, ${kbTexto(resultado.piorCaso.kb)} de ${orcamentoPadrao.cenaKb} KB`,
    `a cena n1 baixa ${kbTexto(cenaN1.kb)}: ${cenaN1.arquivos} GLB com ${kbTexto(cenaN1.glbKb)} e a lista dos modelos no código com ${kbTexto(cenaN1.listaKb)}`,
  ].join("; ");
  if (resultado.ok) {
    console.log(`Modelos: ${resumo}; todos dentro do estilo e do orçamento.`);
  } else {
    console.error(`Modelos (${resumo}): ${resultado.problemas.length} problema(s) em ${pasta}:\n${resultado.problemas.map((p) => `- ${p}`).join("\n")}`);
  }
  process.exit(resultado.ok ? 0 : 1);
}
