// Arrumação 1, critérios 1, 2, 5, 6, 7 e 8: o que a etapa deixa nos documentos
// do repositório real (nome do jogo, decisão 004, referências visuais,
// pendências nos roadmaps das frentes e a skill de avaliar nomes). Os links e a
// contagem do roadmap são do gate de documentos (verificar_documentos.test.js).
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (caminho) => readFileSync(join(RAIZ_REPO, caminho), "utf8").replace(/\r\n/g, "\n");
const existe = (caminho) => existsSync(join(RAIZ_REPO, caminho));

describe("critério 1: documentos em dia", () => {
  const agents = ler("AGENTS.md");
  const tabelaDePastas = agents.slice(agents.indexOf("| Pasta |"), agents.indexOf("Dentro de um módulo"));

  it.each(["`src/mundo/`", "`evals/`", "`tests/`"])("a tabela de pastas do AGENTS.md lista %s", (pasta) => {
    expect(tabelaDePastas).toContain(`| ${pasta} |`);
  });

  it("a tabela de pastas fala em bens e não promete o que já existe", () => {
    expect(tabelaDePastas).not.toMatch(/depois, carregador de modelos e runtime de som/);
    expect(tabelaDePastas).not.toMatch(/melhorias/);
    expect(tabelaDePastas).toMatch(/bens/);
  });

  it("a etapa 4 do mundo é só de animações e efeitos, e o Marco 3 acompanha", () => {
    const etapa4 = ler("docs/frentes/mundo-e-interface.md").split("\n").find((l) => l.startsWith("| 4 |"));
    expect(etapa4).toMatch(/animações e efeitos/i);
    expect(etapa4).not.toMatch(/Peças finais/);
    const marco3 = ler("docs/ROADMAP.md").split("\n").find((l) => l.startsWith("| 3. O visual final"));
    expect(marco3).toMatch(/Modelos 3D \(2/);
    expect(marco3).toMatch(/animações e efeitos/);
  });

  it("o README do mundo marca o que falta como pendente da etapa 2a", () => {
    expect(ler("src/mundo/README.md")).toMatch(/## Pendente da etapa 2a/);
  });

  it("a decisão 003 termina com a nota de situação", () => {
    const decisao = ler("docs/decisoes/003_2026-12-11_loop_da_semana_bens_e_casa.md");
    const nota = decisao.slice(decisao.lastIndexOf("\n## "));
    expect(nota).toMatch(/^\n## Situação/);
    expect(nota).toMatch(/PR #22/);
    expect(nota).toMatch(/horta/);
  });

  it("o roadmap das compras em cartões não diz mais que está parado até o guia", () => {
    expect(ler("src/minijogos/compras-em-cartoes/ROADMAP.md")).not.toMatch(/parada até o guia/);
  });

  it.each(["docs/decisoes/.gitkeep", "docs/plans/done/.gitkeep"])("%s não existe mais", (caminho) => {
    expect(existe(caminho)).toBe(false);
  });
});

describe("critério 2: nome do jogo", () => {
  it("a página se chama Casa em Dia", () => {
    const html = ler("index.html");
    expect(html).toMatch(/<title>Casa em Dia<\/title>/);
    expect(html).toMatch(/content="Casa em Dia: /);
    expect(html).not.toMatch(/Corrida do Carrinho/);
  });

  it("o README da raiz apresenta o jogo e cita compras, cortar a grama e férias", () => {
    const readme = ler("README.md");
    expect(readme.split("\n")[0]).toBe("# Casa em Dia");
    for (const termo of [/compras/i, /cortar a grama/i, /férias/i]) expect(readme).toMatch(termo);
  });

  it("o pacote e o lock se chamam casa-em-dia", () => {
    expect(JSON.parse(ler("package.json")).name).toBe("casa-em-dia");
    const lock = JSON.parse(ler("package-lock.json"));
    expect(lock.name).toBe("casa-em-dia");
    expect(lock.packages[""].name).toBe("casa-em-dia");
  });

  it("a chave do save continua a antiga até o núcleo 6", () => {
    expect(ler("src/nucleo/regras/progresso.js")).toMatch(/PREFIXO = "corrida-do-carrinho\.progresso\."/);
  });
});

describe("critério 5: decisão 004", () => {
  const caminho = "docs/decisoes/004_2026-12-11_compras_roteiro_e_melhorias.md";

  it("existe e registra as decisões finais do dono", () => {
    const texto = ler(caminho);
    for (const trecho of [
      "Mercadão",
      "Mercadinho da esquina",
      "Semana 1: o que a família vai comer?",
      "Prato simples",
      "Prato colorido",
      "Comida prática",
      "Levar",
      "Deixar",
      "cofrinho",
      "em desenvolvimento",
      "48 semanas",
      "rede social",
      "Melhorar este",
      "Melhorar o conjunto",
      "pintura",
      "telhado",
      "R$ 4.500",
      "R$ 750",
      "R$ 18.000",
      "mês 16",
      "R$ 1.353,00 − R$ 1.045,00 = R$ 308,00",
      "arredonda para baixo",
      "24 parcelas",
      "um adulto e uma criança",
      "frete",
      "Nenhum jogador fica mais de três meses sem uma melhoria visível",
      "promocao_relampago",
      "Só conjunto",
      "Peça com conjunto",
      "Só individual",
      "até quatro linhas",
      "teto de conforto (o bem-estar",
      "custa energia",
    ]) {
      expect(texto, trecho).toContain(trecho);
    }
    // Porcentagens com fronteira de palavra: "15%" não conta dentro de "115%".
    for (const padrao of [/\b25% mais caro/, /Desconto de 5% só em obra/, /\b3% ao mês/, /de \+15% na renda/]) expect(texto).toMatch(padrao);
    expect(texto).not.toMatch(/R\$ 4\.000|R\$ 778|Rancho no mercadão|Ir comprando no mercadinho/);
  });

  it("o Marco 1 é só o rancho no Mercadão, e a escolha entra no Marco 2 com o núcleo 6", () => {
    const texto = ler(caminho);
    expect(texto).toMatch(/\*\*Marco 1\*\* \(confirmado pelo autor\): o rancho no Mercadão é a única forma de comprar, sem o cartão de escolha/);
    const roadmap = ler("docs/ROADMAP.md").split("\n");
    expect(roadmap.find((l) => l.startsWith("| 1. A casa jogável"))).toMatch(/sem o cartão de escolha/);
    expect(roadmap.find((l) => l.startsWith("| 2. A vida acontece"))).toMatch(/Mercadão e Mercadinho da esquina/);
    expect(ler("src/minijogos/compras-em-cartoes/ROADMAP.md")).toMatch(/\| 4 \| O cartão do começo do mês, "Mercadão" ou "Mercadinho da esquina"/);
  });

  it("os nomes de tela são Mercadão e Mercadinho da esquina em todo documento vivo", () => {
    for (const doc of ["docs/JOGO.md", "docs/ROADMAP.md", "README.md", "INDEX.md", "src/minijogos/compras-em-cartoes/ROADMAP.md", "src/nucleo/ROADMAP.md", ".claude/skills/avaliar-nomes/SKILL.md"]) {
      expect(ler(doc), doc).not.toMatch(/Rancho no mercadão|Ir comprando no mercadinho|rancho ou mercadinho/);
    }
    expect(ler("docs/JOGO.md")).toMatch(/"Mercadinho da esquina"/);
  });

  it("a raspadinha (seção P) fica para o Marco 2, com valor esperado negativo e os números do jogo", async () => {
    const texto = ler(caminho);
    const secao = texto.slice(texto.indexOf("## P. Raspadinha (Marco 2)"), texto.indexOf("## O que muda na decisão 003"));
    for (const trecho of ["3 ou 4 vezes no ano", "Custa R$ 5", "valor esperado é negativo", "Recusar não tem penalidade", '"Não quero mais"', "fica no save", '"Raspadinhas: gastou R$ X, ganhou R$ Y"']) {
      expect(secao, trecho).toContain(trecho);
    }
    const { default: bens } = await import("../../src/conteudo/dados/bens.json");
    const lista = Array.isArray(bens) ? bens : bens.bens;
    // A dica usa o preço do micro-ondas em bens.json: 48 semanas a R$ 5 ficam perto dele, sem chegar.
    const microOndas = lista.find((b) => b.id === "micro_ondas").niveis.find((n) => n.nivel === 1).precoCentavos;
    const noAno = 500 * 48;
    expect(noAno).toBe(24000);
    expect(noAno).toBeLessThan(microOndas);
    expect(noAno).toBeGreaterThanOrEqual(microOndas * 0.75);
    expect(secao).toContain(`R$ 5 por semana dá R$ ${noAno / 100} no ano, quase um micro-ondas.`);
    expect(ler("src/conteudo/ROADMAP.md")).toMatch(/seção P \(Marco 2\): a raspadinha/);
  });

  it("o README credita os outros repositórios da autora, e o Marco 1 cita o rancho no Mercadão", () => {
    const creditos = ler("README.md").split("## Créditos")[1].split("\n## ")[0];
    expect(creditos).toMatch(/O jogo reaproveita ferramentas dos meus outros repositórios:\n\n- \[nos-modelar\]\(https:\/\/github\.com\/warbookbr\/nos-modelar\): os modelos 3D\.\n- \[nos-sonorizar\]/);
    expect(creditos).toMatch(/\[Monitor de NFC-e\]\(https:\/\/github\.com\/warbookbr\/desafio-IA_QRCODE\) \(branch `main`\).*sem dados pessoais/);
    const marco1 = ler("docs/ROADMAP.md").split("\n").find((l) => l.startsWith("| 1. A casa jogável"));
    expect(marco1.split("|").at(-2)).toMatch(/Compras em cartões \(2 e 3: o rancho no Mercadão/);
  });

  it("os anexos estão versionados e conferem com a decisão", () => {
    const csv = ler("docs/decisoes/004_anexos/roteiro_ano1.csv").trim().split("\n").slice(1);
    expect(csv).toHaveLength(48);
    expect(csv.filter((l) => l.split(",")[2] === "(calma)")).toHaveLength(7);
    expect(csv.filter((l) => /urgente/.test(l.split(",")[3]))).toHaveLength(8);
    for (const anexo of ["roteiro_ano1.md", "balanco_ano1.md", "melhorias.md", "roteiro_ano1.csv"]) {
      expect(ler(`docs/decisoes/004_anexos/${anexo}`), anexo).not.toMatch(/R\$ 4\.000|R\$ 778/);
    }
  });

  it("tem o que muda na 003, as tarefas por frente e a ordem", () => {
    const texto = ler(caminho);
    expect(texto).toMatch(/^## .*decisão 003/im);
    expect(texto).toMatch(/^## Tarefas por frente/m);
    expect(texto).toMatch(/^## Ordem/m);
  });

  it("o JOGO.md e o roadmap macro apontam para a decisão 004", () => {
    expect(ler("docs/JOGO.md")).toMatch(/decisoes\/004_2026-12-11_compras_roteiro_e_melhorias\.md/);
    const roadmap = ler("docs/ROADMAP.md");
    expect(roadmap).toMatch(/decisoes\/004_2026-12-11_compras_roteiro_e_melhorias\.md/);
    const marco1 = roadmap.split("\n").find((l) => l.startsWith("| 1. A casa jogável"));
    expect(marco1).toMatch(/só a dificuldade normal/);
    expect(marco1).toMatch(/roteiro fixo/);
  });
});

describe("critério 6: referências visuais", () => {
  const pasta = "docs/referencias";
  const pngs = existe(pasta) ? readdirSync(join(RAIZ_REPO, pasta)).filter((a) => a.endsWith(".png")) : [];

  it("há as pranchas aprovadas", () => {
    for (const nome of ["meta-regua", "compras-semana3", "compras-escolha", "compras-pergunta", "compras-oferta", "melhoria", "hortas-niveis", "sofas-niveis", "cena-terreno-n1", "cena-terreno-n2", "cena-terreno-n3"]) {
      expect(pngs.some((a) => a.startsWith(nome)), nome).toBe(true);
    }
  });

  it.each(pngs)("%s tem no máximo 150 KB e uma linha no README", (png) => {
    expect(statSync(join(RAIZ_REPO, pasta, png)).size).toBeLessThanOrEqual(150 * 1024);
    expect(readFileSync(join(RAIZ_REPO, pasta, png)).subarray(1, 4).toString()).toBe("PNG");
    const linha = ler(`${pasta}/README.md`).split("\n").find((l) => l.includes(`\`${png}\``));
    expect(linha, png).toMatch(/2026-12-1\d/);
  });
});

describe("critério 6: o build não leva as referências", () => {
  it("o Vite publica só public/ e nenhum código importa docs/", async () => {
    const { default: config } = await import("../../vite.config.js");
    expect(config.publicDir ?? "public").toBe("public");
    expect(config.root ?? ".").not.toMatch(/docs/);
    const { execFileSync } = await import("node:child_process");
    let usos = "";
    try {
      usos = execFileSync("git", ["grep", "-l", "-E", "(import|from|url\\()[^;]*docs/referencias", "--", "src/**/*.js", "index.html"], { cwd: RAIZ_REPO, encoding: "utf8" });
    } catch (erro) {
      if (erro.status !== 1) throw erro; // 1 = nenhum arquivo encontrado
    }
    expect(usos).toBe("");
  });
});

describe("critério 7: pendências nos roadmaps das frentes", () => {
  const nucleo = ler("src/nucleo/ROADMAP.md");
  const mundo = ler("docs/frentes/mundo-e-interface.md");
  const conteudo = ler("src/conteudo/ROADMAP.md");
  const modelos = ler("docs/frentes/modelos-3d.md");
  const evals = ler("docs/frentes/evals.md");

  it.each([
    ["núcleo", nucleo, [/preços em três lugares/i, /casa inicial/, /sortearEvento/, /valoresDoMesDaFamilia/, /hora extra/, /chave do save/i, /rotativo/, /sobra negativa da apertada/i, /entre módulos/i, /"4 semanas"/, /`max-lines`/, /rodapé/i, /prontos baratos/i]],
    ["mundo", mundo, [/encaixe para bem/i, /paleta duplicada/i, /cena-referencia\.json/, /TV, cozinha e banheiro/i, /um mês inteiro no navegador/i, /câmera de rua e casa/i]],
    ["conteúdo", conteudo, [/\| 5 \|/, /cesta de referência/i, /frete/i]],
    ["modelos", modelos, [/expansão n3/i]],
    ["evals", evals, [/decisão 003/i, /histórico.*cresce/i]],
  ])("o roadmap do %s registra as pendências", (_nome, texto, padroes) => {
    expect(texto).toMatch(/Pendências da arrumação/);
    for (const padrao of padroes) expect(texto, String(padrao)).toMatch(padrao);
  });
});

describe("critério 8: skill de avaliar nomes", () => {
  const caminho = ".claude/skills/avaliar-nomes/SKILL.md";

  it("tem frontmatter, checklist e a tabela de saída", () => {
    const texto = ler(caminho);
    expect(texto).toMatch(/^---\nname: avaliar-nomes\ndescription: .+\n---\n/);
    for (const trecho of [/nunca jogou/i, /3 palavras/, /não um conceito/i, /marca/i, /julgamento moral/i, /ícone/i, /mesma tela/i, /sem contexto/i, /subagente/i]) {
      expect(texto).toMatch(trecho);
    }
    expect(texto).toMatch(/\| Nome \| O que um leigo entende \| Problema \| Sugestão \|/);
  });

  it("está no INDEX.md", () => {
    expect(ler("INDEX.md")).toContain("`.claude/skills/avaliar-nomes/SKILL.md`");
  });
});
