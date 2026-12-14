// Mundo 2a.1, critérios 9 a 12 na página de verdade: a tela inicial, a barra
// com quatro indicadores e a régua, o "!" fora da barra, o rancho, o resumo, o
// balanço e um mês inteiro jogado pela API da partida, com o save v2.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dinheiro } from "../../regras/formato.js";
import { abrir, alvosPequenos, foraDaJanela, semAnimacao, semRolagem, subir } from "./servidor.js";

let ambiente;

beforeAll(async () => {
  ambiente = await subir();
}, 180_000);

afterAll(async () => {
  await ambiente?.fechar();
});

const RANCHO = [{ tipo: "oferta", levar: true }, ...[1, 2, 3, 4].map((semana) => ({ tipo: "prato", semana, prato: "simples" })), { tipo: "pagar" }];
const jogar = (pagina, acao) => pagina.evaluate((a) => window.__mundo.jogar(a), acao);
const estado = (pagina) => pagina.evaluate(() => window.__mundo.estado());

describe("a partida na página", { timeout: 120_000 }, () => {
  it("critério 9: sem save, a tela inicial com Normal e as outras desligadas em desenvolvimento", async () => {
    const { pagina, erros, fechar } = await abrir(ambiente, 390, 844, { comecar: false });
    const normal = pagina.locator('[data-dificuldade="normal"]');
    await expect(normal.isVisible()).resolves.toBe(true);
    for (const outra of ["tranquila", "apertada"]) {
      const botao = pagina.locator(`[data-dificuldade="${outra}"]`);
      // aria-disabled: segue no Tab, e o toque não começa nada.
      await expect(botao.getAttribute("aria-disabled")).resolves.toBe("true");
      await expect(botao.textContent()).resolves.toMatch(/Em desenvolvimento/);
      await botao.click({ force: true });
      expect(await estado(pagina)).toMatchObject({ partida: null });
    }
    await normal.focus();
    await pagina.keyboard.press("Tab");
    await expect(pagina.evaluate(() => document.activeElement?.dataset.dificuldade)).resolves.toBe("tranquila");
    await normal.click();
    expect(await estado(pagina)).toMatchObject({ mes: 1, semana: 1, etapa: "rancho" });
    expect(erros).toEqual([]);
    await fechar();
  });

  it.each([
    [390, 844],
    [1280, 720],
  ])("critério 10 em %ix%i: quatro indicadores, o cofrinho no dinheiro, a régua e o \"!\" fora da barra", async (largura, altura) => {
    const { pagina, erros, fechar } = await abrir(ambiente, largura, altura);
    const medidores = await pagina.locator(".barra-medidores [data-medidor]").evaluateAll((els) => els.map((e) => e.dataset.medidor));
    expect(medidores).toEqual(["dinheiro", "saude", "energia", "bemEstar"]);
    await expect(pagina.locator(".medidor-dinheiro").getAttribute("aria-label")).resolves.toMatch(/^Dinheiro: R\$ 1\.405; no cofrinho, R\$ 0/);
    const regua = await pagina.locator(".meta-regua").boundingBox();
    expect(Math.round(regua.height)).toBe(13);
    await expect(pagina.locator(".meta-linha").textContent()).resolves.toMatch(/Meta ·.*Vasinhos de temperos.*R\$ 0 de R\$ 180/);
    // O chip do dinheiro não muda de largura quando o saldo muda.
    const antes = (await pagina.locator(".medidor-dinheiro").boundingBox()).width;
    for (const acao of RANCHO) await jogar(pagina, acao);
    await jogar(pagina, { tipo: "guardar", valorCentavos: 10000 });
    expect((await pagina.locator(".medidor-dinheiro").boundingBox()).width).toBe(antes);
    await expect(pagina.locator(".meta-valor").textContent()).resolves.toBe("R$ 100 de R$ 180");
    // O "!" visível nunca cobre a barra.
    const barra = await pagina.locator(".barra").boundingBox();
    const marcadores = await pagina.locator(".marcador:visible").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
    for (const topo of marcadores) expect(topo).toBeGreaterThanOrEqual(barra.y + barra.height);
    expect(erros).toEqual([]);
    await fechar();
  });

  it("critério 11: avançar abre a oferta e as perguntas; o resumo e o balanço aparecem como cartões", async () => {
    const { pagina, erros, fechar } = await abrir(ambiente, 390, 844);
    const conferir = async (nome) => {
      await semAnimacao(pagina);
      expect(await semRolagem(pagina), nome).toBe(true);
      expect(await foraDaJanela(pagina), nome).toEqual([]);
      expect(await alvosPequenos(pagina), nome).toEqual([]);
    };
    await pagina.locator("button.botao-avancar").click();
    await expect(pagina.locator(".dialogo-rancho .oferta-produto").textContent()).resolves.toMatch(/Fardo de feijão/);
    await conferir("oferta");
    await pagina.getByRole("button", { name: "Levar", exact: true }).click();
    for (let semana = 1; semana <= 4; semana++) {
      await expect(pagina.locator("#rancho-titulo").textContent()).resolves.toBe(`Semana ${semana}: o que a família vai comer?`);
      const nomes = await pagina.locator(".dialogo-rancho .prato-nome").allTextContents();
      expect(nomes).toEqual(["Prato simples", "Prato colorido", "Comida prática"]);
      if (semana === 1) {
        await conferir("pergunta");
        // Sem faixa da oferta no cartão: a resposta vira aviso rápido.
        expect(await pagina.locator(".dialogo-rancho .rancho-retorno").count()).toBe(0);
        await expect(pagina.locator(".aviso-rapido").textContent()).resolves.toMatch(/Boa compra/);
        expect(await pagina.locator(".dialogo-rancho .prato-conteudo").allTextContents()).toEqual(["Arroz, feijão e ovo.", "Arroz, feijão, salada e fruta.", "Congelados e lanches."]);
        // Nada de "null" solto no cartão.
        await expect(pagina.locator(".dialogo-rancho").textContent()).resolves.not.toMatch(/null|undefined/);
        expect(await pagina.locator(".dialogo-rancho .prato-motivo").allTextContents()).toEqual(["falta verdura", "cozinhar", "tem verdura e fruta", "cozinhar e ir à feira", "ultraprocessados", "já vem pronta"]);
        // Nome à esquerda e preço à direita na mesma linha.
        const topo = await pagina.locator(".dialogo-rancho .prato").first().evaluate((p) => [p.querySelector(".prato-nome").getBoundingClientRect(), p.querySelector(".prato-preco").getBoundingClientRect()].map((r) => ({ x: r.x, y: r.y, h: r.height })));
        expect(topo[1].x).toBeGreaterThan(topo[0].x);
        expect(Math.abs(topo[0].y + topo[0].h / 2 - (topo[1].y + topo[1].h / 2))).toBeLessThan(12);
        // Os três pratos mostram as 3 posições de raios, até a comida prática (0 cheios).
        const raios = await pagina.locator(".dialogo-rancho .prato").evaluateAll((ps) => ps.map((p) => [p.querySelectorAll(".raios > span").length, p.querySelectorAll(".raios > .cheia").length]));
        expect(raios).toEqual([[3, 2], [3, 3], [3, 0]]);
        const precos = await pagina.locator(".dialogo-rancho .prato-preco").allTextContents();
        for (const preco of precos) expect(preco).toMatch(/^R\$ \d+$/);
        // Ícone vazio: só contorno fino e claro, sem preenchimento; o cheio é preenchido.
        const estilo = (seletor) => pagina.locator(seletor).first().evaluate((s) => { const svg = s.querySelector("svg"); const p = svg.querySelector("path"); const c = getComputedStyle(p); return { cor: getComputedStyle(svg).color, preenche: Number(c.fillOpacity), traco: parseFloat(c.strokeWidth) }; });
        const vazio = await estilo(".prato[data-prato='pratica'] .raios .vazia");
        const cheio = await estilo(".prato[data-prato='colorido'] .raios .cheia");
        const coracaoCheio = await estilo(".prato[data-prato='colorido'] .coracoes .cheia");
        const coracaoVazio = await estilo(".prato[data-prato='simples'] .coracoes .vazia");
        for (const v of [vazio, coracaoVazio]) expect(v).toMatchObject({ preenche: 0, traco: 1.25 });
        for (const c of [cheio, coracaoCheio]) expect(c.preenche).toBe(1);
        expect(vazio.cor).not.toBe(cheio.cor);
        expect(coracaoVazio.cor).not.toBe(coracaoCheio.cor);
        // Antes da primeira escolha, a linha do total é a ida (com a oferta levada), explicada.
        await expect(pagina.locator(".rancho-total-linha").textContent()).resolves.toBe(`Ida ao Mercadão${dinheiro(900)}`);
        await expect(pagina.locator(".rancho-total-nota").textContent()).resolves.toMatch(/A oferta e os pratos entram no total/);
      }
      if (semana === 2) await expect(pagina.locator(".rancho-total-linha").textContent()).resolves.toBe(`Total da semana 1${dinheiro(31300 + 900 - 1760)}`);
      await pagina.locator('.dialogo-rancho .prato[data-prato="colorido"]').click();
    }
    // Com as quatro respondidas: a lista, o total e "Pagar".
    await expect(pagina.locator("#rancho-titulo").textContent()).resolves.toBe("As compras do mês");
    await expect(pagina.locator(".dialogo-rancho .botao-pagar").textContent()).resolves.toBe(`Pagar ${dinheiro(4 * 31300 + 900 - 1760)}`);
    await pagina.locator(".dialogo-rancho .botao-pagar").click();
    expect(await estado(pagina)).toMatchObject({ etapa: "semana", rancho: false });
    await pagina.locator("button.botao-avancar").click();
    await expect(pagina.locator("#resumo-titulo").textContent()).resolves.toBe("O que mudou na semana 1");
    await expect(pagina.locator(".resumo-linhas").textContent()).resolves.toMatch(/Rancho no Mercadão/);
    await conferir("resumo");
    await pagina.locator(".dialogo-resumo button").click();
    for (let i = 0; i < 2; i++) {
      await pagina.locator("button.botao-avancar").click();
      await pagina.locator(".dialogo-resumo button").click();
    }
    await pagina.locator("button.botao-avancar").click();
    await expect(pagina.locator("#cartao-titulo").textContent()).resolves.toBe("Balanço do mês 1");
    await conferir("balanço");
    // A frase em reais inteiros, os quatro medidores (com a energia) e nada de "=".
    await expect(pagina.locator(".dialogo-balanco .dialogo-texto").textContent()).resolves.not.toMatch(/,00/);
    expect(await pagina.locator(".balanco-medidores .balanco-rotulo").allTextContents()).toEqual(["Saúde", "Energia no mês que vem", "Bem-estar", "Cofrinho"]);
    for (const v of await pagina.locator(".balanco-variacao").allTextContents()) expect(v).toMatch(/^(sem mudança|[+−](R\$ )?\d+)$/);
    await pagina.getByRole("button", { name: "Começar o mês 2" }).click();
    expect(await estado(pagina)).toMatchObject({ mes: 2, semana: 1, etapa: "rancho" });
    expect(erros).toEqual([]);
    await fechar();
  });

  it("critério 12: o mês inteiro pela API da partida, a tela batendo com ela, salvo a cada ação e de volta ao recarregar", async () => {
    const { pagina, erros, fechar } = await abrir(ambiente, 390, 844);
    const salvo = () => pagina.evaluate(() => JSON.parse(localStorage.getItem("casa-em-dia.progresso.v2")));
    for (const [i, acao] of RANCHO.entries()) {
      expect(await jogar(pagina, acao)).toEqual({ ok: true, erro: null });
      expect((await salvo()).acoes).toHaveLength(i + 1);
    }
    expect((await jogar(pagina, { tipo: "comecarMes" })).ok).toBe(false);
    await jogar(pagina, { tipo: "guardar", valorCentavos: 5000 });
    for (let semana = 1; semana <= 4; semana++) {
      expect((await jogar(pagina, { tipo: "avancar" })).ok).toBe(true);
      const e = await estado(pagina);
      if (semana < 4) {
        await expect(pagina.locator(".tempo-texto").textContent()).resolves.toBe(`Mês 1 · Semana ${semana + 1}`);
        await pagina.keyboard.press("Escape");
      } else {
        expect(e.etapa).toBe("balanco");
        await expect(pagina.locator(".dialogo-balanco .balanco-total dd").textContent()).resolves.toBe(dinheiro(e.partida.balanco.saldoFinalCentavos));
      }
    }
    const fim = await estado(pagina);
    const rotuloDoDinheiro = await pagina.locator(".medidor-dinheiro").getAttribute("aria-label");
    expect(rotuloDoDinheiro).toContain("no cofrinho, R$ 50");
    expect(fim.medidores.reserva).toBe(fim.partida.mes.reservaCentavos);
    // O dinheiro da barra é o saldo da partida.
    await expect(pagina.locator(".medidor-dinheiro .medidor-valor").textContent()).resolves.toBe(dinheiro(fim.partida.balanco.saldoFinalCentavos));
    expect((await salvo()).acoes).toHaveLength(RANCHO.length + 5);
    await pagina.reload();
    await pagina.waitForSelector('html[data-estado="pronta"]');
    const recarregado = await estado(pagina);
    expect(recarregado.etapa).toBe("balanco");
    expect(recarregado.partida.balanco.saldoFinalCentavos).toBe(fim.partida.balanco.saldoFinalCentavos);
    await expect(pagina.locator('[data-dificuldade="normal"]').isVisible()).resolves.toBe(false);
    expect(erros).toEqual([]);
    await fechar();
  });

  it("save de outra versão: a tela inicial avisa e o save só sai quando a pessoa começa", async () => {
    const velho = JSON.stringify({ versao: 2, versaoDoJogo: "0/velho", semente: 1, dificuldade: "normal", acoes: [] });
    const { pagina, erros, fechar } = await abrir(ambiente, 390, 844, { comecar: false, antes: `if (!sessionStorage.getItem("ja")) { sessionStorage.setItem("ja", "1"); localStorage.setItem("casa-em-dia.progresso.v2", ${JSON.stringify(velho)}); }` });
    await expect(pagina.locator(".aviso-do-save").textContent()).resolves.toMatch(/outra versão do jogo/);
    expect(await pagina.evaluate(() => localStorage.getItem("casa-em-dia.progresso.v2"))).toBe(velho);
    await pagina.locator('[data-dificuldade="normal"]').click();
    const novo = JSON.parse(await pagina.evaluate(() => localStorage.getItem("casa-em-dia.progresso.v2")));
    expect(novo.versaoDoJogo).not.toBe("0/velho");
    expect(erros).toEqual([]);
    await fechar();
  });

  it("save danificado: a tela inicial avisa, sem apagar", async () => {
    const { pagina, erros, fechar } = await abrir(ambiente, 390, 844, { comecar: false, antes: `if (!sessionStorage.getItem("ja")) { sessionStorage.setItem("ja", "1"); localStorage.setItem("casa-em-dia.progresso.v2", "{"); }` });
    await expect(pagina.locator(".aviso-do-save").textContent()).resolves.toMatch(/danificado/);
    expect(await pagina.evaluate(() => localStorage.getItem("casa-em-dia.progresso.v2"))).toBe("{");
    expect(erros).toEqual([]);
    await fechar();
  });

  it("teclado no rancho e no resumo: o foco fica preso, Esc fecha e o foco volta ao avançar", async () => {
    const { pagina, erros, fechar } = await abrir(ambiente, 390, 844);
    await pagina.locator("button.botao-avancar").click();
    await pagina.getByRole("button", { name: "Deixar", exact: true }).click();
    await expect(pagina.locator(".dialogo-rancho .so-leitor").textContent()).resolves.toBe("Semana 1: o que a família vai comer?");
    for (let i = 0; i < 12; i++) {
      await pagina.keyboard.press("Tab");
      expect(await pagina.evaluate(() => Boolean(document.activeElement?.closest(".dialogo-rancho")))).toBe(true);
    }
    await pagina.keyboard.press("Escape");
    expect(await estado(pagina)).toMatchObject({ rancho: false, etapa: "rancho" });
    await expect(pagina.evaluate(() => document.activeElement?.classList.contains("botao-avancar"))).resolves.toBe(true);
    // O botão de fechar do rancho também fecha, para quem usa toque.
    await pagina.locator("button.botao-avancar").click();
    await pagina.locator(".dialogo-rancho .botao-fechar").click();
    expect(await estado(pagina)).toMatchObject({ rancho: false });
    for (const acao of [...[1, 2, 3, 4].map((semana) => ({ tipo: "prato", semana, prato: "simples" })), { tipo: "pagar" }]) await jogar(pagina, acao);
    await pagina.locator("button.botao-avancar").click();
    await expect(pagina.evaluate(() => Boolean(document.activeElement?.closest(".dialogo-resumo")))).resolves.toBe(true);
    await pagina.keyboard.press("Tab");
    expect(await pagina.evaluate(() => Boolean(document.activeElement?.closest(".dialogo-resumo")))).toBe(true);
    await pagina.keyboard.press("Escape");
    await expect(pagina.evaluate(() => document.activeElement?.classList.contains("botao-avancar"))).resolves.toBe(true);
    expect(erros).toEqual([]);
    await fechar();
  });

  it("o cofrinho e a melhoria esperam o rancho; depois, guardar e melhorar pela tela mudam a barra", async () => {
    const { pagina, erros, fechar } = await abrir(ambiente, 390, 844);
    await pagina.locator(".medidor-dinheiro").click();
    await expect(pagina.locator(".cofrinho-painel").textContent()).resolves.toMatch(/Antes, as compras do mês/);
    await expect(pagina.getByRole("button", { name: "Guardar R$ 50" }).isDisabled()).resolves.toBe(true);
    await pagina.keyboard.press("Escape");
    for (const acao of RANCHO) await jogar(pagina, acao);
    await pagina.locator(".medidor-dinheiro").click();
    await pagina.getByRole("button", { name: "Guardar R$ 50" }).click();
    await expect(pagina.locator(".cofrinho-resumo").textContent()).resolves.toMatch(/No cofrinho\s*R\$ 50/);
    await pagina.keyboard.press("Escape");
    // A cerca: "a frente" e "a cerca toda", sem "Melhorar este" (mundo 2a.3, critério 2).
    await pagina.locator('.alvo-objeto[data-objeto="cerca"]').focus();
    await pagina.keyboard.press("Enter");
    await expect(pagina.getByRole("button", { name: /Melhorar a frente \(R\$ 480\)/ }).count()).resolves.toBe(1);
    await expect(pagina.getByRole("button", { name: /Melhorar a cerca toda/ }).count()).resolves.toBe(1);
    await expect(pagina.getByRole("button", { name: /Melhorar este/ }).count()).resolves.toBe(0);
    await pagina.keyboard.press("Escape");
    // O micro-ondas pelo balão do fogão (mundo 2a.3, critério 1): aparece na bancada.
    const antes = (await estado(pagina)).medidores.dinheiro;
    expect(await pagina.evaluate(() => window.__mundo.estado().niveis["movel-micro-ondas"])).toBe(0);
    await pagina.locator('.alvo-objeto[data-objeto="fogao"]').focus();
    await pagina.keyboard.press("Enter");
    await pagina.getByRole("button", { name: /Comprar micro-ondas \(R\$ 300\)/ }).click();
    const depois = await estado(pagina);
    expect(depois.medidores.dinheiro).toBe(antes - 30000);
    expect(depois.niveis["movel-micro-ondas"]).toBe(1);
    await expect(pagina.locator(".balao").isHidden()).resolves.toBe(true);
    await pagina.waitForFunction(() => window.__mundo.fonte("movel-micro-ondas") === "micro-ondas.glb", null, { timeout: 20_000 });
    await expect(pagina.locator(".medidor-dinheiro .medidor-valor").textContent()).resolves.toBe(dinheiro(depois.medidores.dinheiro));
    expect(erros).toEqual([]);
    await fechar();
  });

  it("mês 3: \"Melhorar a frente (R$ 480)\" pelo balão sobe os 8 módulos da frente, cobra R$ 480 e a meta fica \"Cumprida\" (revisão do PR #45, achados 1 e 2)", async () => {
    const { pagina, erros, fechar } = await abrir(ambiente, 390, 844);
    for (let mes = 1; mes <= 2; mes++) {
      // Os meses 1 e 2 têm oferta; o 3, não.
      for (const acao of RANCHO) await jogar(pagina, acao);
      for (let s = 0; s < 4; s++) await jogar(pagina, { tipo: "avancar" });
      await jogar(pagina, { tipo: "comecarMes" });
    }
    for (const acao of RANCHO) if (acao.tipo !== "oferta") await jogar(pagina, acao);
    // Fecha o resumo e o cartão que a API deixou abertos.
    await pagina.keyboard.press("Escape");
    await pagina.keyboard.press("Escape");
    const antes = await estado(pagina);
    expect(antes.mes).toBe(3);
    expect(antes.meta.nome).toBe("Cerca da frente");
    await expect(pagina.locator(".meta-valor").textContent()).resolves.toMatch(/de R\$ 480$/);
    await pagina.locator('.alvo-objeto[data-objeto="cerca"]').focus();
    await pagina.keyboard.press("Enter");
    await pagina.getByRole("button", { name: /Melhorar a frente \(R\$ 480\)/ }).click();
    const depois = await estado(pagina);
    const frente = Object.keys(depois.niveis).filter((a) => a.startsWith("cerca-frente-"));
    expect(frente).toHaveLength(8);
    expect(frente.every((a) => depois.niveis[a] === 2)).toBe(true);
    expect(Object.keys(depois.niveis).filter((a) => a.startsWith("cerca-") && !a.startsWith("cerca-frente-")).every((a) => depois.niveis[a] === 1)).toBe(true);
    expect(depois.medidores.dinheiro).toBe(antes.medidores.dinheiro - 48000);
    await expect(pagina.locator(".meta-valor").textContent()).resolves.toBe("Cumprida");
    expect(erros).toEqual([]);
    await fechar();
  });

  it("lentidão depois de \"pronta\" (mundo 2a.3, critério 4): com os GLB ainda entrando, o toque em Normal responde em menos de 500 ms e a carga desenha no máximo um quadro a cada 500 ms", async () => {
    const contexto = await ambiente.navegador.newContext({ viewport: { width: 390, height: 844 } });
    const pagina = await contexto.newPage();
    // CPU 6 vezes mais lenta, como na revisão do PR #33.
    await (await contexto.newCDPSession(pagina)).send("Emulation.setCPUThrottlingRate", { rate: 6 });
    await pagina.goto(ambiente.url);
    await pagina.waitForSelector('html[data-estado="pronta"]', { timeout: 60_000 });
    const quadrosAntes = await pagina.evaluate(() => window.__mundo.quadros().desenhados);
    // O tempo é o do Event Timing do navegador (o mesmo do INP): da entrada do toque até o quadro seguinte, com a espera na fila.
    await pagina.evaluate(() => {
      window.__respostas = [];
      new PerformanceObserver((lista) => lista.getEntries().forEach((e) => window.__respostas.push(e.duration))).observe({ type: "event", durationThreshold: 16 });
    });
    const botao = await pagina.locator('[data-dificuldade="normal"]').boundingBox();
    await pagina.mouse.click(botao.x + botao.width / 2, botao.y + botao.height / 2);
    await pagina.waitForFunction(() => window.__mundo.estado().partida !== null, null, { polling: "raf" });
    await pagina.waitForTimeout(300);
    const respostas = await pagina.evaluate(() => window.__respostas);
    // Sem nenhuma entrada do Event Timing, o teste não mediu nada (revisão do PR #45, achado 4).
    expect(respostas.length).toBeGreaterThan(0);
    const resposta = Math.max(...respostas);
    // Bom no INP é até 200 ms; "precisa melhorar" vai até 500 ms. Antes da 2a.3, de 240 a 360 ms com esta CPU; agora, cerca de 250 ms.
    expect(resposta).toBeLessThan(500);
    const comeco = Date.now();
    await pagina.waitForFunction(() => window.__mundo.modelosProntos(), null, { timeout: 60_000 });
    const duracao = Date.now() - comeco;
    // Quadros da carga: um a cada 500 ms, mais os do toque e do enquadramento (folga de 10).
    const quadros = (await pagina.evaluate(() => window.__mundo.quadros().desenhados)) - quadrosAntes;
    expect(quadros).toBeLessThanOrEqual(Math.ceil(duracao / 500) + 10);
    await contexto.close();
  });

  it("Recomeçar pede confirmação; \"Continuar jogando\" mantém o save e \"Recomeçar\" apaga", async () => {
    const { pagina, erros, fechar } = await abrir(ambiente, 390, 844);
    for (const acao of RANCHO) await jogar(pagina, acao);
    await pagina.locator(".botao-menu").click();
    await pagina.getByRole("button", { name: "Recomeçar" }).click();
    await expect(pagina.locator("#recomeco-titulo").isVisible()).resolves.toBe(true);
    await pagina.getByRole("button", { name: "Continuar jogando" }).click();
    expect((await estado(pagina)).partida).not.toBeNull();
    await pagina.locator(".botao-menu").click();
    await pagina.getByRole("button", { name: "Recomeçar" }).click();
    await pagina.locator(".dialogo-recomeco").getByRole("button", { name: "Recomeçar" }).click();
    expect((await estado(pagina)).partida).toBeNull();
    expect(await pagina.evaluate(() => localStorage.getItem("casa-em-dia.progresso.v2"))).toBeNull();
    expect(erros).toEqual([]);
    await fechar();
  });
});
